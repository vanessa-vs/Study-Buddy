// Configuración de TFT_eSPI para la pantalla de Study Buddy:
// TFT 2.4" SPI 240x320 con táctil resistivo XPT2046 (Naylamp SKU 000144).
//
// Cómo usarlo (TFT_eSPI no lee archivos del sketch):
//   1. Abre la carpeta de la librería: Documentos/Arduino/libraries/TFT_eSPI/
//   2. En User_Setup_Select.h comenta la línea  #include <User_Setup.h>
//      y añade:                                   #include <User_Setups/User_Setup_StudyBuddy.h>
//   3. Copia este archivo a  TFT_eSPI/User_Setups/User_Setup_StudyBuddy.h
//
// Si la pantalla se ve en blanco o con colores raros, prueba ST7789_DRIVER en lugar de ILI9341_DRIVER
// (la tienda indica que según el lote puede venir con uno u otro controlador).

#define USER_SETUP_INFO "Study Buddy TFT 2.4"

#define ILI9341_DRIVER
// #define ST7789_DRIVER

#define TFT_WIDTH  240
#define TFT_HEIGHT 320

// ESP32 DevKit — bus VSPI compartido por pantalla y táctil
#define TFT_MISO 19
#define TFT_MOSI 23
#define TFT_SCLK 18
#define TFT_CS   15
#define TFT_DC    2
#define TFT_RST   4
#define TOUCH_CS 21   // T_CS del táctil (T_CLK, T_DIN, T_DO van a 18, 23 y 19)

#define LOAD_GLCD
#define LOAD_FONT2
#define LOAD_FONT4
#define LOAD_FONT7
#define LOAD_GFXFF
#define SMOOTH_FONT

#define SPI_FREQUENCY        40000000
#define SPI_READ_FREQUENCY   20000000
#define SPI_TOUCH_FREQUENCY   2500000
