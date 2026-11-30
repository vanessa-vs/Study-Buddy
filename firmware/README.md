# Firmware del robot Study Buddy (ESP32)

Cada minuto el robot pide sus próximos recordatorios a la API, mantiene la hora por NTP y,
a la hora programada, muestra el mensaje en la pantalla y hace sonar el buzzer.
Al **tocar la pantalla** el aviso queda como *visto* (se refleja en Recordatorios → Historial).

## Material

- ESP32 DevKit (38 o 30 pines)
- Pantalla TFT 2.4" SPI 240×320 táctil (ILI9341/ST7789 + XPT2046)
- Buzzer (pasivo o activo) + resistencia de 100 Ω en serie (opcional)

## Conexiones

| Pantalla | ESP32 | | Táctil | ESP32 |
|---|---|---|---|---|
| VCC / VDD33 | 3V3 | | T_CLK | GPIO 18 |
| GND | GND | | T_CS | GPIO 21 |
| CS | GPIO 15 | | T_DIN | GPIO 23 |
| RESET / RST | GPIO 4 | | T_DO | GPIO 19 |
| DC | GPIO 2 | | T_IRQ | sin conectar |
| SDI / MOSI | GPIO 23 | | | |
| SCK | GPIO 18 | | **Buzzer +** | **GPIO 25** |
| LED | 3V3 | | Buzzer − | GND |
| SDO / MISO | GPIO 19 | | | |

La pantalla funciona a **3.3 V**: no la alimentes con 5 V.

## Preparar el IDE de Arduino

1. **Placa:** Gestor de placas → instala *esp32* de Espressif (3.x). Selecciona **ESP32 Dev Module**.
2. **Librerías:** Gestor de librerías → instala **TFT_eSPI** (Bodmer) y **ArduinoJson** (Benoit Blanchon, v7).
3. **Configura TFT_eSPI** (no lee la configuración desde el sketch):
   - Copia [`study-buddy-esp32/User_Setup_StudyBuddy.h`](study-buddy-esp32/User_Setup_StudyBuddy.h) a `Documentos/Arduino/libraries/TFT_eSPI/User_Setups/`.
   - En `TFT_eSPI/User_Setup_Select.h`, comenta `#include <User_Setup.h>` y añade `#include <User_Setups/User_Setup_StudyBuddy.h>`.

## Vincular y cargar

1. En la web: **Perfil → Mi robot → Vincular robot**. Copia `DEVICE_TOKEN` (solo se muestra una vez).
2. Copia `config.example.h` como **`config.h`** (en la misma carpeta) y rellena WiFi y `DEVICE_TOKEN`.
   `config.h` no se sube a GitHub.
3. Abre `study-buddy-esp32.ino`, compila y sube. Abre el Monitor Serie a 115200 para ver los mensajes `[api]`.

En Perfil, el robot pasará a **Conectado** en cuanto haga su primera consulta.

## Problemas frecuentes

- **Pantalla en blanco o colores invertidos:** cambia `ILI9341_DRIVER` por `ST7789_DRIVER` en `User_Setup_StudyBuddy.h`.
- **`[api] GET /reminders -> 401`:** la clave no coincide; vuelve a vincular y copia el nuevo `DEVICE_TOKEN`.
- **`-> 404`:** la Edge Function `device-api` no está desplegada (ver `supabase/README.md`).
- **El buzzer no suena:** si es activo (2 pines, suena con 5 V directos), pon `BUZZER_PASSIVE 0`.
- **No toma el táctil:** ajusta el umbral `getTouchRawZ() > 400` en `touched()`.

## Limitaciones de esta versión

- Las fuentes integradas no tienen tildes: «Matemáticas» se muestra «Matematicas» y se omiten «¡» y «¿».
  Para tildes reales: generar una fuente *smooth* (.vlw) con caracteres latinos y cargarla con `tft.loadFont()`.
- TLS sin verificar certificado (`setInsecure()`), suficiente para el prototipo.
- Si el robot está apagado a la hora del aviso, ese aviso se pierde (solo dispara avisos con menos de 2 min de retraso).
