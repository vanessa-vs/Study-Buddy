/*
 * Study Buddy — firmware base para ESP32
 *
 * Flujo: cada pocos segundos pide a la API sus próximos recordatorios (hora en epoch UTC)
 * y el estado del modo enfoque, mantiene la hora con NTP y, cuando llega el momento,
 * muestra el aviso y hace sonar el buzzer. El aviso se confirma ("Listo") o se pospone.
 * La red corre en el otro núcleo para que las animaciones y el táctil no se congelen.
 *
 * Librerías (Gestor de librerías del IDE de Arduino):
 *   - TFT_eSPI (Bodmer)      → configurar con User_Setup_StudyBuddy.h (ver README)
 *   - ArduinoJson (v7)
 * Placa: "ESP32 Dev Module" (paquete esp32 de Espressif, versión 3.x)
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <TFT_eSPI.h>
#include <time.h>
#include "config.h"

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------
// Va arriba: el IDE de Arduino genera prototipos que usan este tipo.
enum Mood { MOOD_NORMAL, MOOD_BLINK, MOOD_HAPPY, MOOD_SAD };

TFT_eSPI tft;
TFT_eSprite ticker(&tft);        // franja que desliza los mensajes largos
Preferences prefs;

struct Reminder {
  char id[37];
  time_t at;          // epoch UTC
  char message[64];   // ya convertido a ASCII para las fuentes de la pantalla
  bool sound;
  bool fired;
};

struct Focus {
  bool active;
  bool running;       // false = en pausa
  bool onBreak;
  time_t endsAt;      // epoch UTC, solo si running
  int remaining;      // segundos, solo si está en pausa
  int total;
  char title[64];
};

// Lo que devuelve una consulta a la API.
struct Snapshot {
  Reminder items[20];
  int count;
  int tzOffsetMin;
  Focus focus;
};

struct Ack {
  char id[37];
  time_t at;
  bool seen;
};

const int MAX_ITEMS = 20;
Reminder items[MAX_ITEMS];
int itemCount = 0;
Focus focus = {};
int tzOffsetMin = -300;                 // la API lo envía; -300 = Lima

// Compartido con la tarea de red (protegido por netLock).
SemaphoreHandle_t netLock;
QueueHandle_t ackQueue;
Snapshot inbox;
bool inboxFresh = false;
volatile bool apiOk = false;

enum Screen { SCREEN_IDLE, SCREEN_ALERT, SCREEN_FOCUS };
Screen screen = SCREEN_IDLE;

Reminder alert;
unsigned long alertStartMs = 0;
unsigned long lastBeepMs = 0;
const unsigned long BEEP_EVERY_MS = 5000;
const unsigned long BEEP_FOR_MS = 30000;     // repite el pitido durante 30 s
const unsigned long ALERT_TIMEOUT_MS = 300000; // la alerta se quita sola a los 5 min

// Avisos pospuestos (viven en memoria: se pierden si se reinicia el robot).
const int SNOOZE_MIN = 5;
const int MAX_SNOOZED = 4;
struct Snoozed { bool used; time_t again; Reminder r; };
Snoozed snoozed[MAX_SNOOZED] = {};

bool dirty = true;                 // hay que redibujar la pantalla actual
int lastDrawnMinute = -1;
int lastDrawnSecond = -1;
unsigned long nextBlinkMs = 3000;

// Frases de ánimo durante el enfoque (sin tildes: las fuentes son ASCII).
const unsigned long CHEER_EVERY_S = 300;     // cambia cada 5 min
const char *const CHEERS[] = {
  "Tu puedes! Una cosa a la vez.",
  "Vas muy bien, sigue asi!",
  "Cada minuto cuenta.",
  "Respira hondo y continua.",
  "Tu yo del futuro te lo agradece.",
  "Estas avanzando, no pares!",
};
const int CHEER_COUNT = sizeof CHEERS / sizeof CHEERS[0];
const char *shownCheer = nullptr;

// Colores de la marca (RGB565)
uint16_t C_INK, C_BG, C_SUN, C_LILAC, C_WHITE, C_MUTED, C_GREEN;

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

// Las fuentes integradas solo tienen ASCII: "¡Es hora de estudiar! Matemáticas" → "Es hora de estudiar! Matematicas".
// (Para tildes reales habría que cargar una fuente "smooth" .vlw; ver README.)
void asciiFold(const char *in, char *out, size_t n) {
  size_t o = 0;
  for (size_t i = 0; in[i] && o + 1 < n; i++) {
    uint8_t c = (uint8_t)in[i];
    if (c < 0x80) { out[o++] = (char)c; continue; }
    uint8_t d = (uint8_t)in[i + 1];
    if (!d) break;                              // secuencia cortada al final del texto
    char m = 0;
    if (c == 0xC3) {
      switch (d) {
        case 0xA1: m = 'a'; break; case 0xA9: m = 'e'; break; case 0xAD: m = 'i'; break;
        case 0xB3: m = 'o'; break; case 0xBA: m = 'u'; break; case 0xBC: m = 'u'; break;
        case 0xB1: m = 'n'; break; case 0x81: m = 'A'; break; case 0x89: m = 'E'; break;
        case 0x8D: m = 'I'; break; case 0x93: m = 'O'; break; case 0x9A: m = 'U'; break;
        case 0x9C: m = 'U'; break; case 0x91: m = 'N'; break;
      }
    }
    // ¡ (C2 A1) y ¿ (C2 BF) se omiten; cualquier otro carácter multibyte también.
    if (m) out[o++] = m;
    i++;                                        // salta el segundo byte
    while (in[i + 1] && (uint8_t)in[i + 1] >= 0x80 && (uint8_t)in[i + 1] < 0xC0) i++; // y los de continuación
  }
  out[o] = 0;
}

void beep(int times) {
  for (int i = 0; i < times; i++) {
#if BUZZER_PASSIVE
    tone(BUZZER_PIN, 2200, 150);
    delay(260);
#else
    digitalWrite(BUZZER_PIN, HIGH); delay(150);
    digitalWrite(BUZZER_PIN, LOW);  delay(110);
#endif
  }
}

// Un toque nuevo (no se repite mientras el dedo siga apoyado).
bool tapped(int &x, int &y) {
  static bool wasDown = false;
  static unsigned long lastMs = 0;
  uint16_t tx = 0, ty = 0;
  bool down = tft.getTouch(&tx, &ty);
  bool fresh = down && !wasDown && millis() - lastMs > 300;
  wasDown = down;
  if (!fresh) return false;
  lastMs = millis();
  x = tx;
  y = ty;
  return true;
}

// La posición del toque necesita calibrarse una vez; se guarda en la memoria del ESP32.
// Para repetirlo: mantén el dedo en la pantalla mientras enciendes el robot.
void setupTouch() {
  uint16_t cal[5];
  prefs.begin("studybuddy", false);
  bool stored = prefs.getBytes("touch", cal, sizeof cal) == sizeof cal;
  if (!stored || tft.getTouchRawZ() > 400) {
    tft.fillScreen(C_BG);
    tft.setTextDatum(MC_DATUM);
    tft.setTextColor(C_WHITE, C_BG);
    tft.drawString("Calibrar pantalla", 160, 100, 4);
    tft.drawString("Toca la punta de cada flecha", 160, 140, 2);
    delay(800);
    tft.calibrateTouch(cal, C_SUN, C_BG, 15);
    prefs.putBytes("touch", cal, sizeof cal);
  }
  prefs.end();
  tft.setTouch(cal);
}

struct tm localTime(time_t utc) {
  time_t local = utc + tzOffsetMin * 60;
  struct tm t;
  gmtime_r(&local, &t);
  return t;
}

// ---------------------------------------------------------------------------
// Dibujo
// ---------------------------------------------------------------------------

// Solo la cara (permite parpadear sin redibujar toda la mascota).
void drawFace(int cx, int cy, int s, Mood mood) {   // s ≈ radio de la cabeza
  tft.fillRoundRect(cx - s * 7 / 10, cy - s / 5, s * 7 / 5, s, s / 2, C_WHITE);
  int ew = max(3, s / 7), eh = max(6, s / 3);
  int lx = cx - s / 3, rx = cx + s / 3, ey = cy - s / 20;
  int my = cy + s * 2 / 5, mw = s / 3, th = max(2, s / 12);

  if (mood == MOOD_HAPPY) {                 // ojos ^ ^ y sonrisa
    for (int k = 0; k < th; k++) {
      tft.drawLine(lx - ew, ey + eh / 2 + k, lx, ey + k, C_INK);
      tft.drawLine(lx, ey + k, lx + ew, ey + eh / 2 + k, C_INK);
      tft.drawLine(rx - ew, ey + eh / 2 + k, rx, ey + k, C_INK);
      tft.drawLine(rx, ey + k, rx + ew, ey + eh / 2 + k, C_INK);
      tft.drawLine(cx - mw / 2, my + k, cx, my + th + 2 + k, C_INK);
      tft.drawLine(cx, my + th + 2 + k, cx + mw / 2, my + k, C_INK);
    }
    return;
  }

  if (mood == MOOD_BLINK) {
    tft.fillRect(lx - ew, ey + eh / 2, ew * 2, th, C_INK);
    tft.fillRect(rx - ew, ey + eh / 2, ew * 2, th, C_INK);
  } else {
    tft.fillRoundRect(lx - ew / 2, ey, ew, eh, ew / 2, C_INK);
    tft.fillRoundRect(rx - ew / 2, ey, ew, eh, ew / 2, C_INK);
  }

  if (mood == MOOD_SAD) {                   // cejas caídas, boca triste y una lágrima
    for (int k = 0; k < th; k++) {
      tft.drawLine(lx - ew, ey - 1 + k, lx + ew, ey - th - 3 + k, C_INK);
      tft.drawLine(rx - ew, ey - th - 3 + k, rx + ew, ey - 1 + k, C_INK);
      tft.drawLine(cx - mw / 2, my + th + 3 + k, cx, my + k, C_INK);
      tft.drawLine(cx, my + k, cx + mw / 2, my + th + 3 + k, C_INK);
    }
    uint16_t tear = tft.color565(70, 170, 255);
    tft.fillCircle(lx - ew / 2, ey + eh + th + 1, th, tear);
    tft.fillTriangle(lx - ew / 2 - th, ey + eh + th + 1, lx - ew / 2 + th, ey + eh + th + 1, lx - ew / 2, ey + eh - th, tear);
  } else {                                  // sonrisa curva
    int half = max(1, s / 5), depth = max(3, s / 7);
    for (int dx = -half; dx <= half; dx++)
      tft.fillRect(cx + dx, my + depth - depth * dx * dx / (half * half) - 1, 1, th, C_INK);
  }
}

// Mascota dentro de su círculo blanco.
void drawMascot(int cx, int cy, int s, Mood mood = MOOD_NORMAL) {
  tft.fillCircle(cx, cy, s * 3 / 2 + 1, C_WHITE);
  int hy = cy - 2;
  tft.fillCircle(cx - s, hy + s / 5, s * 2 / 5, C_INK);
  tft.fillCircle(cx + s, hy + s / 5, s * 2 / 5, C_INK);
  tft.fillCircle(cx - s - 2, hy + s / 5, s / 4, C_LILAC);
  tft.fillCircle(cx + s + 2, hy + s / 5, s / 4, C_LILAC);
  tft.fillRoundRect(cx - s, hy - s, s * 2, s * 2, s, C_INK);
  drawFace(cx, hy, s, mood);
}

// Parpadeo ocasional para que el robot se vea vivo.
void blink(int cx, int cy, int s) {
  if (millis() < nextBlinkMs) return;
  drawFace(cx, cy - 2, s, MOOD_BLINK);
  delay(120);
  drawFace(cx, cy - 2, s, MOOD_NORMAL);
  nextBlinkMs = millis() + random(2500, 6000);
}

// Barrido de izquierda a derecha antes de dibujar la pantalla siguiente.
void wipe(uint16_t color) {
  const int STEP = 32, EDGE = 8;
  for (int x = 0; x < 320; x += STEP) {
    tft.fillRect(x, 0, STEP, 240, color);
    if (x + STEP < 320) tft.fillRect(x + STEP, 0, EDGE, 240, C_SUN);
    delay(12);
  }
}

// La mascota "salta" al aparecer.
void popMascot(int cx, int cy, int s, Mood mood) {
  const int pct[] = {45, 80, 112, 100};
  for (int i = 0; i < 4; i++) {
    tft.fillRect(cx - s * 2, cy - s * 2 + 4, s * 4, s * 4 - 8, C_BG);
    drawMascot(cx, cy, s * pct[i] / 100, mood);
    delay(55);
  }
}

// Mensaje de una línea: fijo si cabe; si no, se desliza como una marquesina.
struct Marquee {
  char text[96];
  int x, y, w;
  uint16_t color, bg;
  int textW, offset;
  unsigned long nextMs;
} marquee;

const int MARQUEE_GAP = 50;

void renderMarquee() {
  ticker.fillSprite(marquee.bg);
  ticker.setTextColor(marquee.color, marquee.bg);
  ticker.setTextDatum(TL_DATUM);
  ticker.drawString(marquee.text, -marquee.offset, 0, 4);
  if (marquee.textW > marquee.w)
    ticker.drawString(marquee.text, marquee.textW + MARQUEE_GAP - marquee.offset, 0, 4);
  ticker.pushSprite(marquee.x, marquee.y);
}

void startMarquee(const char *text, int x, int y, int w, uint16_t color, uint16_t bg) {
  strlcpy(marquee.text, text, sizeof marquee.text);
  marquee.x = x; marquee.y = y; marquee.w = w;
  marquee.color = color; marquee.bg = bg;
  marquee.textW = tft.textWidth(marquee.text, 4);
  marquee.offset = 0;
  marquee.nextMs = millis() + 1500;        // pausa para leer el principio
  ticker.deleteSprite();
  ticker.createSprite(w, 28);
  renderMarquee();
}

void updateMarquee() {
  if (marquee.textW <= marquee.w || (long)(millis() - marquee.nextMs) < 0) return;
  marquee.nextMs = millis() + 30;
  marquee.offset += 2;
  if (marquee.offset >= marquee.textW + MARQUEE_GAP) {
    marquee.offset = 0;
    marquee.nextMs = millis() + 1500;
  }
  renderMarquee();
}

void drawTopBar(const char *right) {
  tft.fillRect(0, 0, 320, 24, C_INK);
  tft.setTextColor(C_MUTED, C_INK);
  tft.setTextDatum(ML_DATUM);
  tft.drawString("STUDY BUDDY", 10, 12, 2);
  tft.setTextDatum(MR_DATUM);
  tft.drawString(right, 310, 12, 2);
}

const char *connectionLabel() {
  return WiFi.status() == WL_CONNECTED ? (apiOk ? "conectado" : "sin servidor") : "sin WiFi";
}

// Parte `text` por palabras dentro de `w` píxeles (fuente 4). Devuelve el número de líneas;
// con `draw` además las escribe, centradas o alineadas a la izquierda.
int wrapText(const char *text, int x, int y, int w, uint16_t color, uint16_t bg, bool draw, bool centered = false) {
  tft.setTextColor(color, bg);
  tft.setTextDatum(centered ? TC_DATUM : TL_DATUM);
  char line[64] = "", word[64];
  int lines = 0;
  const char *p = text;
  while (*p) {
    int wi = 0;
    while (*p && *p != ' ' && wi < 63) word[wi++] = *p++;
    word[wi] = 0;
    while (*p == ' ') p++;
    char candidate[128];
    if (line[0]) snprintf(candidate, sizeof candidate, "%s %s", line, word);
    else strlcpy(candidate, word, sizeof candidate);
    if (line[0] && tft.textWidth(candidate, 4) > w) {
      if (draw) tft.drawString(line, x, y + lines * 28, 4);
      lines++;
      strlcpy(line, word, sizeof line);
    } else {
      strlcpy(line, candidate, sizeof line);
    }
  }
  if (line[0]) {
    if (draw) tft.drawString(line, x, y + lines * 28, 4);
    lines++;
  }
  return lines;
}

int nextReminder(time_t now) {
  int next = -1;
  for (int i = 0; i < itemCount; i++)
    if (!items[i].fired && items[i].at >= now && (next < 0 || items[i].at < items[next].at)) next = i;
  return next;
}

void drawIdle(time_t now) {
  struct tm t = localTime(now);
  tft.fillScreen(C_BG);
  drawTopBar(connectionLabel());
  drawMascot(70, 100, 34);

  char clock[6];
  snprintf(clock, sizeof clock, "%02d:%02d", t.tm_hour, t.tm_min);
  tft.setTextColor(C_WHITE, C_BG);
  tft.setTextDatum(MC_DATUM);
  tft.drawString(clock, 225, 100, 7);

  // Próximo recordatorio (o el pospuesto, si suena antes)
  int next = nextReminder(now);
  const Reminder *show = next >= 0 ? &items[next] : nullptr;
  time_t when = show ? show->at : 0;
  const char *label = "PROXIMO";
  for (int i = 0; i < MAX_SNOOZED; i++)
    if (snoozed[i].used && (!show || snoozed[i].again < when)) {
      show = &snoozed[i].r;
      when = snoozed[i].again;
      label = "POSPUESTO";
    }

  tft.fillRoundRect(10, 172, 300, 58, 10, C_INK);
  tft.setTextDatum(TL_DATUM);
  tft.setTextColor(C_MUTED, C_INK);
  if (show) {
    struct tm n = localTime(when);
    char head[40];
    bool today = n.tm_yday == t.tm_yday;
    snprintf(head, sizeof head, "%s  %s %02d:%02d", label, today ? "hoy" : "manana", n.tm_hour, n.tm_min);
    tft.drawString(head, 20, 180, 2);
    startMarquee(show->message, 20, 200, 280, C_SUN, C_INK);
  } else {
    marquee.textW = 0;
    tft.drawString("Sin recordatorios proximos", 20, 192, 2);
  }
}

// Botones del aviso: [Posponer] a la izquierda, [Listo] a la derecha.
const int BUTTON_Y = 184;

void drawAlert() {
  wipe(C_BG);
  struct tm t = localTime(alert.at);
  char hhmm[6];
  snprintf(hhmm, sizeof hhmm, "%02d:%02d", t.tm_hour, t.tm_min);
  drawTopBar(hhmm);
  popMascot(60, 100, 28, MOOD_NORMAL);

  // El texto se centra en vertical según las líneas que ocupe.
  int lines = wrapText(alert.message, 116, 0, 196, C_SUN, C_BG, false);
  wrapText(alert.message, 116, max(30, 102 - lines * 14), 196, C_SUN, C_BG, true);

  char later[24];
  snprintf(later, sizeof later, "En %d min", SNOOZE_MIN);
  tft.fillRoundRect(10, BUTTON_Y, 142, 48, 10, C_INK);
  tft.fillRoundRect(168, BUTTON_Y, 142, 48, 10, C_SUN);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(C_WHITE, C_INK);
  tft.drawString(later, 81, BUTTON_Y + 25, 4);
  tft.setTextColor(C_INK, C_SUN);
  tft.drawString("Listo!", 239, BUTTON_Y + 25, 4);
}

// Pantalla breve de reacción (listo, pospuesto, sesión terminada…).
void showReaction(Mood mood, const char *title, const char *sub, uint16_t wipeColor, unsigned long holdMs) {
  wipe(wipeColor);
  tft.fillScreen(C_BG);
  popMascot(160, 90, 34, mood);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(C_WHITE, C_BG);
  tft.drawString(title, 160, 172, 4);
  tft.setTextColor(C_MUTED, C_BG);
  tft.drawString(sub, 160, 204, 2);
  delay(holdMs);
}

int focusSecondsLeft(time_t now) {
  if (!focus.running) return focus.remaining;
  long left = (long)(focus.endsAt - now);
  return left > 0 ? (int)left : 0;
}

const char *focusCheer(time_t now) {
  if (!focus.running) return "En pausa. Aqui te espero.";
  if (focus.onBreak) return "Estira, bebe agua y descansa.";
  int left = focusSecondsLeft(now);
  if (left <= 120) return "Ya casi! Ultimo esfuerzo.";
  int elapsed = focus.total - left;
  if (elapsed < (int)CHEER_EVERY_S) return "Modo enfoque. Vamos!";
  return CHEERS[(elapsed / CHEER_EVERY_S - 1) % CHEER_COUNT];
}

void drawCheer(const char *text) {
  tft.fillRoundRect(10, 164, 300, 70, 10, C_INK);
  int lines = wrapText(text, 160, 0, 284, C_SUN, C_INK, false, true);
  wrapText(text, 160, 199 - lines * 14 + 2, 284, C_SUN, C_INK, true, true);
}

// Parte que cambia cada segundo: cuenta atrás, barra de progreso y frase de ánimo.
void drawFocusTick(time_t now) {
  int left = focusSecondsLeft(now);
  char clock[8];
  snprintf(clock, sizeof clock, "%02d:%02d", left / 60, left % 60);
  tft.setTextColor(focus.running ? C_WHITE : C_MUTED, C_BG);
  tft.setTextDatum(MC_DATUM);
  tft.setTextPadding(170);
  tft.drawString(clock, 220, 82, 7);
  tft.setTextPadding(0);

  int done = focus.total > 0 ? constrain((focus.total - left) * 170 / focus.total, 0, 170) : 0;
  tft.fillRect(135, 122, done, 8, focus.onBreak ? C_GREEN : C_SUN);
  tft.fillRect(135 + done, 122, 170 - done, 8, C_INK);

  const char *cheer = focusCheer(now);
  if (cheer != shownCheer) {
    // Al cambiar de frase (no en la primera), la mascota celebra un momento.
    if (shownCheer && focus.running) popMascot(66, 92, 30, MOOD_HAPPY);
    shownCheer = cheer;
    drawCheer(cheer);
  }
}

void drawFocus(time_t now) {
  tft.fillScreen(C_BG);
  drawTopBar(focus.onBreak ? "DESCANSO" : focus.running ? "MODO ENFOQUE" : "EN PAUSA");
  drawMascot(66, 92, 30, focus.onBreak ? MOOD_HAPPY : MOOD_NORMAL);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(C_MUTED, C_BG);
  char title[22];
  strlcpy(title, focus.title, sizeof title);
  if (strlen(focus.title) >= sizeof title) strcpy(title + sizeof title - 4, "...");
  tft.drawString(title, 220, 44, 2);
  shownCheer = nullptr;
  drawFocusTick(now);
}

void drawMessage(const char *title, const char *sub) {
  tft.fillScreen(C_BG);
  drawMascot(160, 90, 34);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(C_WHITE, C_BG);
  tft.drawString(title, 160, 172, 4);
  tft.setTextColor(C_MUTED, C_BG);
  tft.drawString(sub, 160, 202, 2);
}

// ---------------------------------------------------------------------------
// Red
// ---------------------------------------------------------------------------

bool apiRequest(const char *method, const char *path, const String &body, String &response) {
  WiFiClientSecure client;
  client.setInsecure(); // prototipo: no verifica el certificado. Para producción, usa setCACert().
  HTTPClient http;
  String url = String(API_URL) + path;
  if (!http.begin(client, url)) return false;
  http.setTimeout(10000);
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  int code;
  if (strcmp(method, "POST") == 0) {
    http.addHeader("Content-Type", "application/json");
    code = http.POST(body);
  } else {
    code = http.GET();
  }
  response = http.getString();
  http.end();
  if (code != 200) Serial.printf("[api] %s %s -> %d %s\n", method, path, code, response.c_str());
  return code == 200;
}

// --- Todo lo que sigue hasta netTask corre en el núcleo de red ---

bool fetchReminders(Snapshot &out, unsigned long &pollEveryMs) {
  String res;
  if (!apiRequest("GET", "/reminders", "", res)) return false;
  JsonDocument doc;
  if (deserializeJson(doc, res)) return false;

  memset(&out, 0, sizeof out);
  out.tzOffsetMin = doc["tz_offset_min"] | -300;
  pollEveryMs = (unsigned long)(doc["poll_after_s"] | 60) * 1000UL;

  for (JsonObject it : doc["items"].as<JsonArray>()) {
    if (out.count >= MAX_ITEMS) break;
    Reminder &r = out.items[out.count++];
    strlcpy(r.id, it["id"] | "", sizeof r.id);
    r.at = (time_t)(it["at"] | 0L);
    asciiFold(it["message"] | "", r.message, sizeof r.message);
    r.sound = it["sound"] | true;
  }

  JsonObject f = doc["focus"];
  if (!f.isNull()) {
    out.focus.active = true;
    out.focus.running = strcmp(f["status"] | "", "running") == 0;
    out.focus.onBreak = strcmp(f["phase"] | "", "break") == 0;
    out.focus.endsAt = (time_t)(f["ends_at"] | 0L);
    out.focus.remaining = f["remaining_s"] | 0;
    out.focus.total = f["total_s"] | 0;
    asciiFold(f["title"] | "", out.focus.title, sizeof out.focus.title);
  }
  return true;
}

bool sendAck(const Ack &a) {
  char body[128];
  snprintf(body, sizeof body, "{\"reminder_id\":\"%s\",\"at\":%ld,\"status\":\"%s\"}", a.id, (long)a.at, a.seen ? "seen" : "delivered");
  String res;
  return apiRequest("POST", "/ack", body, res);
}

void ensureWifi() {
  static unsigned long lastTry = 0;
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - lastTry < 10000) return;
  lastTry = millis();
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void netTask(void *) {
  static Snapshot fresh;                  // static: demasiado grande para la pila
  unsigned long pollEveryMs = 15000, lastPollMs = 0;
  bool polledOnce = false;
  for (;;) {
    ensureWifi();
    if (WiFi.status() == WL_CONNECTED) {
      Ack a;
      while (xQueueReceive(ackQueue, &a, 0) == pdTRUE) sendAck(a);

      if (!polledOnce || millis() - lastPollMs > pollEveryMs) {
        polledOnce = true;
        lastPollMs = millis();
        bool ok = fetchReminders(fresh, pollEveryMs);
        apiOk = ok;
        if (ok) {
          xSemaphoreTake(netLock, portMAX_DELAY);
          memcpy(&inbox, &fresh, sizeof inbox);
          inboxFresh = true;
          xSemaphoreGive(netLock);
        }
      }
    }
    vTaskDelay(pdMS_TO_TICKS(100));
  }
}

// --- Núcleo principal ---

void queueAck(const Reminder &r, bool seen) {
  Ack a = {};
  strlcpy(a.id, r.id, sizeof a.id);
  a.at = r.at;
  a.seen = seen;
  xQueueSend(ackQueue, &a, 0);
}

bool wasFired(const char *id, time_t at) {
  for (int i = 0; i < itemCount; i++)
    if (items[i].at == at && strcmp(items[i].id, id) == 0) return items[i].fired;
  return false;
}

// Aplica la última respuesta de la API; solo pide redibujar si cambió algo visible.
void applyInbox(time_t now) {
  static Snapshot s;
  xSemaphoreTake(netLock, portMAX_DELAY);
  bool has = inboxFresh;
  if (has) memcpy(&s, &inbox, sizeof s);
  inboxFresh = false;
  xSemaphoreGive(netLock);
  if (!has) return;

  for (int i = 0; i < s.count; i++) s.items[i].fired = wasFired(s.items[i].id, s.items[i].at);
  bool listChanged = s.count != itemCount || memcmp(items, s.items, sizeof(Reminder) * s.count) != 0;
  bool focusChanged = memcmp(&focus, &s.focus, sizeof focus) != 0;

  // La cuenta atrás de enfoque terminó (la web la borra justo al llegar a cero).
  bool finished = focus.active && focus.running && !focus.onBreak && focus.endsAt - now <= 20 &&
                  !(s.focus.active && !s.focus.onBreak);

  memcpy(items, s.items, sizeof(Reminder) * s.count);
  itemCount = s.count;
  tzOffsetMin = s.tzOffsetMin;
  focus = s.focus;

  if (finished && screen == SCREEN_FOCUS) {
    beep(2);
    showReaction(MOOD_HAPPY, "Lo lograste!", "Sesion completada. Toma un descanso.", C_SUN, 4000);
    dirty = true;
  }
  if ((listChanged && screen == SCREEN_IDLE) || (focusChanged && screen == SCREEN_FOCUS)) dirty = true;
}

// ---------------------------------------------------------------------------
// Alerta
// ---------------------------------------------------------------------------

void startAlert(const Reminder &r, bool firstTime) {
  alert = r;
  screen = SCREEN_ALERT;
  drawAlert();
  alertStartMs = millis();
  lastBeepMs = millis();
  if (alert.sound) beep(3);
  if (firstTime) queueAck(alert, false);
}

void closeAlert() {
  screen = SCREEN_IDLE;
  dirty = true;
}

void snoozeAlert(time_t now) {
  int slot = 0;                                   // si están todos ocupados, se reemplaza el más antiguo
  for (int i = 0; i < MAX_SNOOZED; i++) {
    if (!snoozed[i].used) { slot = i; break; }
    if (snoozed[i].again < snoozed[slot].again) slot = i;
  }
  snoozed[slot] = {true, now + SNOOZE_MIN * 60, alert};
  char sub[48];
  snprintf(sub, sizeof sub, "Te lo recuerdo en %d minutos.", SNOOZE_MIN);
  beep(1);
  showReaction(MOOD_SAD, "Oh... esta bien", sub, C_INK, 2500);
  wipe(C_BG);
  closeAlert();
}

void updateAlert(time_t now) {
  int x, y;
  if (tapped(x, y) && y >= BUTTON_Y - 12) {
    if (x < 160) {
      snoozeAlert(now);
    } else {
      queueAck(alert, true);
      beep(1);
      showReaction(MOOD_HAPPY, "Genial!", "A por ello.", C_SUN, 1500);
      wipe(C_BG);
      closeAlert();
    }
    return;
  }
  unsigned long elapsed = millis() - alertStartMs;
  if (alert.sound && elapsed < BEEP_FOR_MS && millis() - lastBeepMs > BEEP_EVERY_MS) {
    lastBeepMs = millis();
    beep(3);
  }
  if (elapsed > ALERT_TIMEOUT_MS) closeAlert();
}

// Dispara el siguiente aviso que toque (nuevo o pospuesto).
bool fireDueReminder(time_t now) {
  for (int i = 0; i < MAX_SNOOZED; i++) {
    if (snoozed[i].used && now >= snoozed[i].again) {
      snoozed[i].used = false;
      startAlert(snoozed[i].r, false);
      return true;
    }
  }
  for (int i = 0; i < itemCount; i++) {
    Reminder &r = items[i];
    // Dispara si ya es la hora y no han pasado más de 2 min (evita avisos viejos al encender).
    if (!r.fired && now >= r.at && now - r.at < 120) {
      r.fired = true;
      startAlert(r, true);
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Arduino
// ---------------------------------------------------------------------------

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);

  tft.init();
  tft.setRotation(1); // horizontal 320x240
  C_INK = tft.color565(42, 24, 103);
  C_BG = tft.color565(30, 16, 76);
  C_SUN = tft.color565(255, 201, 60);
  C_LILAC = tft.color565(200, 183, 246);
  C_WHITE = TFT_WHITE;
  C_MUTED = tft.color565(190, 180, 225);
  C_GREEN = tft.color565(90, 214, 150);

  setupTouch();

  drawMessage("Hola!", "Conectando al WiFi...");
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(250);

  drawMessage("Hola!", "Sincronizando la hora...");
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  for (int i = 0; i < 40 && time(nullptr) < 1700000000; i++) delay(250);

  netLock = xSemaphoreCreateMutex();
  ackQueue = xQueueCreate(8, sizeof(Ack));
  xTaskCreatePinnedToCore(netTask, "net", 12288, nullptr, 1, nullptr, 0);

  beep(1);
}

void loop() {
  time_t now = time(nullptr);
  if (now <= 1700000000) { delay(100); return; }   // aún sin hora

  applyInbox(now);

  if (screen == SCREEN_ALERT) {
    updateAlert(now);
    delay(20);
    return;
  }
  if (fireDueReminder(now)) return;

  Screen wanted = focus.active ? SCREEN_FOCUS : SCREEN_IDLE;
  if (wanted != screen) {
    wipe(C_BG);
    screen = wanted;
    dirty = true;
  }

  struct tm t = localTime(now);
  static bool lastApiOk = false;
  static bool lastWifi = false;
  bool wifi = WiFi.status() == WL_CONNECTED;
  if (apiOk != lastApiOk || wifi != lastWifi) {
    lastApiOk = apiOk;
    lastWifi = wifi;
    if (screen == SCREEN_IDLE) dirty = true;
  }

  if (screen == SCREEN_FOCUS) {
    if (dirty) drawFocus(now);
    else if (t.tm_sec != lastDrawnSecond) drawFocusTick(now);
    blink(66, 92, 30);
  } else {
    if (dirty || t.tm_min != lastDrawnMinute) drawIdle(now);
    updateMarquee();
    blink(70, 100, 34);
  }
  dirty = false;
  lastDrawnMinute = t.tm_min;
  lastDrawnSecond = t.tm_sec;

  delay(20);
}
