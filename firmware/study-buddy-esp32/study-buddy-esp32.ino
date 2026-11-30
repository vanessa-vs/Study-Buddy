/*
 * Study Buddy — firmware base para ESP32
 *
 * Flujo: cada minuto pide a la API sus próximos recordatorios (hora en epoch UTC),
 * mantiene la hora con NTP y, cuando llega el momento, muestra el mensaje en la
 * pantalla TFT y hace sonar el buzzer. Al tocar la pantalla, marca el aviso como visto.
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
#include <TFT_eSPI.h>
#include <time.h>
#include "config.h"

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------
TFT_eSPI tft;

struct Reminder {
  char id[37];
  time_t at;          // epoch UTC
  char message[64];   // ya convertido a ASCII para las fuentes de la pantalla
  bool sound;
  bool fired;
};

const int MAX_ITEMS = 20;
Reminder items[MAX_ITEMS];
int itemCount = 0;

int tzOffsetMin = -300;                 // la API lo envía; -300 = Lima
unsigned long pollEveryMs = 60000;
unsigned long lastPollMs = 0;
bool polledOnce = false;
bool apiOk = false;

bool alertActive = false;
Reminder alert;
unsigned long alertStartMs = 0;
unsigned long lastBeepMs = 0;
const unsigned long BEEP_EVERY_MS = 5000;
const unsigned long BEEP_FOR_MS = 30000;     // repite el pitido durante 30 s
const unsigned long ALERT_TIMEOUT_MS = 300000; // la alerta se quita sola a los 5 min

bool idleDirty = true;
int lastDrawnMinute = -1;

// Colores de la marca (RGB565)
uint16_t C_INK, C_BG, C_SUN, C_LILAC, C_WHITE, C_MUTED;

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

bool touched() {
  static unsigned long lastTouchMs = 0;
  if (millis() - lastTouchMs < 600) return false;     // antirrebote
  if (tft.getTouchRawZ() > 400) { lastTouchMs = millis(); return true; }
  return false;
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

void drawMascot(int cx, int cy, int s) {   // s ≈ radio de la cabeza
  tft.fillCircle(cx - s, cy + s / 5, s * 2 / 5, C_INK);
  tft.fillCircle(cx + s, cy + s / 5, s * 2 / 5, C_INK);
  tft.fillCircle(cx - s - 2, cy + s / 5, s / 4, C_LILAC);
  tft.fillCircle(cx + s + 2, cy + s / 5, s / 4, C_LILAC);
  tft.fillRoundRect(cx - s, cy - s, s * 2, s * 2, s, C_INK);
  tft.fillRoundRect(cx - s * 7 / 10, cy - s / 5, s * 7 / 5, s, s / 2, C_WHITE);
  int ew = max(3, s / 7), eh = max(6, s / 3);
  tft.fillRoundRect(cx - s / 3 - ew / 2, cy - s / 20, ew, eh, ew / 2, C_INK);
  tft.fillRoundRect(cx + s / 3 - ew / 2, cy - s / 20, ew, eh, ew / 2, C_INK);
  tft.fillRoundRect(cx - s / 6, cy + s * 2 / 5, s / 3, max(2, s / 12), 1, C_INK);
}

void drawTopBar(const char *right) {
  tft.fillRect(0, 0, 320, 24, C_INK);
  tft.setTextColor(C_MUTED, C_INK);
  tft.setTextDatum(ML_DATUM);
  tft.drawString("STUDY BUDDY", 10, 12, 2);
  tft.setTextDatum(MR_DATUM);
  tft.drawString(right, 310, 12, 2);
}

// Escribe `text` con la fuente 4 partiendo por palabras dentro de `w` píxeles.
void drawWrapped(const char *text, int x, int y, int w, uint16_t color, uint16_t bg) {
  tft.setTextColor(color, bg);
  tft.setTextDatum(TL_DATUM);
  char line[64] = "", word[64];
  int li = 0, lineY = y;
  const char *p = text;
  while (*p) {
    int wi = 0;
    while (*p && *p != ' ' && wi < 63) word[wi++] = *p++;
    word[wi] = 0;
    while (*p == ' ') p++;
    char candidate[128];
    snprintf(candidate, sizeof candidate, li ? "%s %s" : "%s%s", line, word);
    if (tft.textWidth(candidate, 4) > w && li) {
      tft.drawString(line, x, lineY, 4);
      lineY += 28;
      strlcpy(line, word, sizeof line);
      li = strlen(line);
    } else {
      strlcpy(line, candidate, sizeof line);
      li = strlen(line);
    }
  }
  if (li) tft.drawString(line, x, lineY, 4);
}

void drawIdle(time_t now) {
  struct tm t = localTime(now);
  if (!idleDirty && t.tm_min == lastDrawnMinute) return;
  idleDirty = false;
  lastDrawnMinute = t.tm_min;

  tft.fillScreen(C_BG);
  drawTopBar(WiFi.status() == WL_CONNECTED ? (apiOk ? "conectado" : "sin servidor") : "sin WiFi");

  tft.fillCircle(70, 100, 52, C_WHITE);
  drawMascot(70, 98, 34);

  char clock[6];
  snprintf(clock, sizeof clock, "%02d:%02d", t.tm_hour, t.tm_min);
  tft.setTextColor(C_WHITE, C_BG);
  tft.setTextDatum(MC_DATUM);
  tft.drawString(clock, 225, 100, 7);

  // Próximo recordatorio
  int next = -1;
  for (int i = 0; i < itemCount; i++)
    if (!items[i].fired && items[i].at >= now && (next < 0 || items[i].at < items[next].at)) next = i;

  tft.fillRoundRect(10, 172, 300, 58, 10, C_INK);
  tft.setTextDatum(TL_DATUM);
  tft.setTextColor(C_MUTED, C_INK);
  if (next >= 0) {
    struct tm n = localTime(items[next].at);
    char head[40];
    bool today = n.tm_yday == t.tm_yday;
    snprintf(head, sizeof head, "PROXIMO  %s %02d:%02d", today ? "hoy" : "manana", n.tm_hour, n.tm_min);
    tft.drawString(head, 20, 180, 2);
    tft.setTextColor(C_SUN, C_INK);
    char shortMsg[30];
    strlcpy(shortMsg, items[next].message, sizeof shortMsg);
    tft.drawString(shortMsg, 20, 200, 4);
  } else {
    tft.drawString("Sin recordatorios proximos", 20, 192, 2);
  }
}

void drawAlert() {
  tft.fillScreen(C_BG);
  struct tm t = localTime(alert.at);
  char hhmm[6];
  snprintf(hhmm, sizeof hhmm, "%02d:%02d", t.tm_hour, t.tm_min);
  drawTopBar(hhmm);
  tft.fillCircle(60, 100, 44, C_WHITE);
  drawMascot(60, 98, 28);
  drawWrapped(alert.message, 116, 50, 196, C_SUN, C_BG);
  tft.fillRoundRect(10, 196, 300, 34, 8, C_INK);
  tft.setTextColor(C_WHITE, C_INK);
  tft.setTextDatum(MC_DATUM);
  tft.drawString("Toca para confirmar", 160, 213, 2);
}

void drawMessage(const char *title, const char *sub) {
  tft.fillScreen(C_BG);
  tft.fillCircle(160, 90, 52, C_WHITE);
  drawMascot(160, 88, 34);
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

bool wasFired(const char *id, time_t at) {
  for (int i = 0; i < itemCount; i++)
    if (items[i].at == at && strcmp(items[i].id, id) == 0) return items[i].fired;
  return false;
}

bool fetchReminders() {
  String res;
  if (!apiRequest("GET", "/reminders", "", res)) return false;
  JsonDocument doc;
  if (deserializeJson(doc, res)) return false;

  tzOffsetMin = doc["tz_offset_min"] | tzOffsetMin;
  pollEveryMs = (unsigned long)(doc["poll_after_s"] | 60) * 1000UL;

  Reminder fresh[MAX_ITEMS];
  int n = 0;
  for (JsonObject it : doc["items"].as<JsonArray>()) {
    if (n >= MAX_ITEMS) break;
    Reminder &r = fresh[n++];
    strlcpy(r.id, it["id"] | "", sizeof r.id);
    r.at = (time_t)(it["at"] | 0L);
    asciiFold(it["message"] | "", r.message, sizeof r.message);
    r.sound = it["sound"] | true;
    r.fired = wasFired(r.id, r.at);
  }
  memcpy(items, fresh, sizeof(Reminder) * n);
  itemCount = n;
  Serial.printf("[api] %d recordatorios proximos\n", n);
  return true;
}

void sendAck(const Reminder &r, const char *status) {
  char body[128];
  snprintf(body, sizeof body, "{\"reminder_id\":\"%s\",\"at\":%ld,\"status\":\"%s\"}", r.id, (long)r.at, status);
  String res;
  apiRequest("POST", "/ack", body, res);
}

void ensureWifi() {
  static unsigned long lastTry = 0;
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - lastTry < 10000) return;
  lastTry = millis();
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  idleDirty = true;
}

// ---------------------------------------------------------------------------
// Alerta
// ---------------------------------------------------------------------------

void startAlert(const Reminder &r) {
  alert = r;
  alertActive = true;
  alertStartMs = millis();
  lastBeepMs = millis();
  drawAlert();
  if (alert.sound) beep(3);
  sendAck(alert, "delivered");
}

void updateAlert() {
  if (touched()) {
    alertActive = false;
    beep(1);
    sendAck(alert, "seen");
    idleDirty = true;
    return;
  }
  unsigned long elapsed = millis() - alertStartMs;
  if (alert.sound && elapsed < BEEP_FOR_MS && millis() - lastBeepMs > BEEP_EVERY_MS) {
    lastBeepMs = millis();
    beep(3);
  }
  if (elapsed > ALERT_TIMEOUT_MS) {
    alertActive = false;
    idleDirty = true;
  }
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

  drawMessage("Hola!", "Conectando al WiFi...");
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(250);

  drawMessage("Hola!", "Sincronizando la hora...");
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  for (int i = 0; i < 40 && time(nullptr) < 1700000000; i++) delay(250);

  beep(1);
}

void loop() {
  ensureWifi();
  time_t now = time(nullptr);
  bool clockOk = now > 1700000000;

  if (WiFi.status() == WL_CONNECTED && (!polledOnce || millis() - lastPollMs > pollEveryMs)) {
    polledOnce = true;
    lastPollMs = millis();
    bool ok = fetchReminders();
    if (ok != apiOk) idleDirty = true;
    apiOk = ok;
    if (ok) idleDirty = true;
  }

  if (!alertActive && clockOk) {
    for (int i = 0; i < itemCount; i++) {
      Reminder &r = items[i];
      // Dispara si ya es la hora y no han pasado más de 2 min (evita avisos viejos al encender).
      if (!r.fired && now >= r.at && now - r.at < 120) {
        r.fired = true;
        startAlert(r);
        break;
      }
    }
  }

  if (alertActive) updateAlert();
  else if (clockOk) drawIdle(now);

  delay(50);
}
