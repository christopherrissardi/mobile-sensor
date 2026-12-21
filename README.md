# Mobile Sensor

Transforme qualquer smartphone Android parado em uma **mini tela de monitoramento de hardware e temperaturas** para o seu PC (estilo Turing Smart Screen / AIDA64 SensorPanel), rodando direto no navegador do celular via **Wi-Fi (LAN)** ou **cabo USB (`adb reverse`)**, **sem instalar dependências `npm` nem APK no celular**.

Todos os nomes de hardware, temperaturas, clocks, threads, voltagens, discos, partições, ventoinhas e interfaces de rede são **detectados automaticamente** a partir do seu PC via **LibreHardwareMonitor** (com fallback automático via `nvidia-smi` + sistema operacional).

---

## Recursos

- **3 compartimentos separados na tela do celular:**
  - **Painel:** Visão principal encaixada 100% na tela (paisagem e retrato), sem rolagem infinita.
  - **Sensores:** Folha detalhada com carga por thread (até 24 threads), clock/consumo por núcleo, Hot Spot, VRAM Clock, PCIe Rx/Tx, saúde SMART dos SSDs (`Life %`), leitura/escrita (`MB/s`), partições Windows, temperaturas/voltagens da placa-mãe, RPM das ventoinhas e tráfego de rede.
  - **Ajustes:** Personalização visual e ajustes opcionais de DPI/Resolução/Brilho do Android via ADB.
- **4 temas visuais com layouts distintos:**
  - **AMD Ryzen Red:** Banner CPU largo no topo + marca AMD + gráfico de barras das threads + 4 cards na base.
  - **NVIDIA GeForce:** Coluna esquerda dedicada à GPU com arco de temperatura e VRAM + pilha à direita.
  - **Turing Dual Gauge:** Dois mostradores circulares centrais (`CPU` e `GPU`) + tira inferior tripla.
  - **AIDA64 Bench:** Quadrantes técnicos simétricos com gráficos de linha ao vivo (60s) sem anéis.
- **Logos SVG originais sem caixa/borda:** Identificação automática de **AMD**, **NVIDIA** e **Intel** pelos sensores reais do computador.
- **Personalização ao vivo:** Escolha tema, fundo (`Preto Puro`, `Carvão`, `Azul Escuro`), cor de acento, escala de fonte e orientação — sincronizado em tempo real via Server-Sent Events (`SSE`).
- **Zero dependências externas:** Backend em Node.js nativo (`node:http`) e frontend vanilla compatível inclusive com **Android 8+ / Chrome 68+**.

---

## Requisitos no Windows

1. **[Node.js 18+](https://nodejs.org/)** (testado no Node 24).
2. **[LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor)** (recomendado para temperaturas de CPU, SSDs, placa-mãe, voltagens e RPM de fans):
   ```powershell
   winget install LibreHardwareMonitor.LibreHardwareMonitor
   ```
   *(Ao rodar pela primeira vez como Administrador, o script já configura automaticamente o Remote Web Server do LibreHardwareMonitor na porta `8085`.)*
3. *(Opcional)* **[Android SDK Platform-Tools (`adb`)](https://developer.android.com/tools/releases/platform-tools)** para usar o modo cabo USB (`adb reverse`), abrir o navegador automaticamente ou ajustar brilho/DPI pelo painel:
   ```powershell
   winget install Google.PlatformTools
   ```

---

## Como usar

1. Clone o repositório:
   ```powershell
   git clone https://github.com/christopherrissardi/mobile-sensor.git
   cd mobile-sensor
   ```

2. **Modo Wi-Fi LAN (recomendado):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1 -Lan
   ```
   - O script inicia o LibreHardwareMonitor (se instalado), sobe o servidor em `0.0.0.0:8787`, detecta o IP local do PC e exibe a URL (ex.: `http://192.168.x.x:8787/`) — se houver um celular conectado via ADB, já abre automaticamente no navegador dele.
   - Depois de aberto no celular, você pode usar apenas um carregador de parede ou porta USB só para energia (dica: portas USB 2.0/3.0 comuns de placa-mãe fornecem ~500–900mA, o que pode não segurar a carga de celulares com tela LCD sempre acesa; para uso contínuo 24/7, prefira um carregador USB dedicado).

3. **Modo cabo USB (`localhost` via `adb reverse`):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1
   ```
   - Não precisa de Wi-Fi no celular (funciona com o `adb reverse tcp:8787 tcp:8787`, reaplicado automaticamente pelo watcher se o cabo reconectar).

4. **Tela cheia estilo display dedicado no celular:**
   - No Chrome/navegador do Android, toque em **FS** na barra do painel ou vá ao menu `⋮` → **Adicionar à tela inicial** para abrir sem barra de endereço, e toque em **▲** para ocultar o menu superior.

---

## Testes

```powershell
npm test
```

## Licença

[MIT](LICENSE)
