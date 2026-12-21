# Mobile Sensor

**Português** | [English](README.en.md)

Transforme qualquer smartphone Android parado em uma **mini tela de monitoramento de hardware e temperaturas** para o seu PC (inspirado no Turing Smart Screen e AIDA64 SensorPanel) — rodando direto no navegador do celular via **Wi-Fi (LAN)** ou **cabo USB (`adb reverse`)**.

- **Sem precisar instalar APK no Android** — funciona direto no navegador mobile (compatível inclusive com **Android 8+ / Chrome 68+**).
- **Zero dependências `npm`** — backend em Node.js puro (`node:http`) + frontend em HTML/CSS/JS nativo.
- **Detecção 100% automática de hardware** — CPU, GPU, RAM, discos, temperaturas da placa-mãe, voltagens, ventoinhas e placas de rede são descobertos automaticamente do seu computador.

---

## Como funciona

```text
[ PC Windows ]
  LibreHardwareMonitor (:8085/data.json) ──► Ponte Node.js SSE (:8787)
  (Fallback automático: nvidia-smi + OS)         │
                                                 ├──► Wi-Fi LAN (http://<IP-DO-PC>:8787)  [Recomendado]
                                                 └──► Cabo USB (adb reverse tcp:8787)
                                                 ▼
[ Navegador no Celular Android ]
  Stream ao vivo (~1s) · 4 temas trocáveis · Layout dedicado em tela cheia
```

---

## Recursos

### 3 Compartimentos Separados
1. **Painel:** Visão principal dimensionada para caber **100% na tela do celular** (paisagem ou retrato), sem rolagem infinita.
2. **Sensores:** Folha detalhada e rolável com carga por thread (até 24 threads), clocks/consumo por núcleo, GPU Hot Spot, VRAM Clock, PCIe Rx/Tx, saúde SMART dos SSDs (`Life %`), leitura/escrita em MB/s, partições Windows, temperaturas de VRM/Chipset, voltagens (`Vcore`, `+12V`, `+5V`, `+3.3V`, `DIMM`), RPM das ventoinhas e tráfego por interface de rede.
3. **Ajustes:** Compartimento exclusivo para personalização de temas, fundo, paleta de cores, escala de fonte, orientação e controles opcionais via ADB (escala DPI, resolução e brilho da tela).

### 4 Temas com Layouts Distintos
| Tema | Layout e Foco |
| :--- | :--- |
| **AMD Ryzen Red** | Banner largo da CPU no topo + logo AMD + gráfico de barras por thread + 4 cards na base |
| **NVIDIA GeForce** | Coluna esquerda em altura total dedicada à GPU (anel de temp e VRAM) + pilha à direita |
| **Turing Dual Gauge** | Dois grandes anéis circulares lado a lado (`CPU` e `GPU`) + faixa tripla inferior |
| **AIDA64 Bench** | Grade técnica 2×2 sem anéis com gráficos de linha ao vivo (60s) de CPU e GPU |

*As logos originais sem borda (**AMD**, **NVIDIA**, **Intel**) alternam automaticamente conforme a CPU e a GPU detectadas.*

---

## Requisitos no Windows

1. **[Node.js 18+](https://nodejs.org/)**
2. **[LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor)** *(recomendado para temperaturas da CPU, SSDs, placa-mãe/VRM, voltagens e RPM das ventoinhas)*:
   ```powershell
   winget install LibreHardwareMonitor.LibreHardwareMonitor
   ```
   > O script de inicialização ativa automaticamente o servidor HTTP embutido do LibreHardwareMonitor (`127.0.0.1:8085`). Execute o LibreHardwareMonitor como Administrador para liberar os drivers de leitura de CPU e SuperIO.
3. *(Opcional)* **[Android SDK Platform-Tools (`adb`)](https://developer.android.com/tools/releases/platform-tools)** *(necessário apenas para o modo cabo USB `adb reverse`, abertura automática no celular ou controle remoto de brilho/DPI)*:
   ```powershell
   winget install Google.PlatformTools
   ```

---

## Início Rápido

### 1. Clone o repositório
```powershell
git clone https://github.com/christopherrissardi/mobile-sensor.git
cd mobile-sensor
```

### 2. Inicie no modo Wi-Fi LAN *(Recomendado)*
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1 -Lan
```
- Inicia o **LibreHardwareMonitor** (se instalado) e sobe o servidor Node em `0.0.0.0:8787`.
- Detecta o IP local do PC e exibe a URL (ex.: `http://192.168.x.x:8787/`).
- Se houver um Android conectado com Depuração USB ativa, abre o painel automaticamente no navegador do celular; caso contrário, basta digitar a URL exibida no navegador do aparelho.

> **Dica de energia para uso contínuo 24/7:** Portas USB 2.0/3.0 comuns de placa-mãe costumam fornecer apenas `500–900 mA`, o que pode não segurar a carga do celular com a tela sempre acesa. Usando o **modo Wi-Fi LAN (`-Lan`)**, você pode ligar o celular em um carregador USB de parede dedicado enquanto recebe os sensores sem interrupção.

### 3. Alternativa: modo apenas USB (`adb reverse`)
Caso não queira usar Wi-Fi no aparelho:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1
```
- Encaminha `tcp:8787` via cabo USB (`adb reverse tcp:8787 tcp:8787`) e abre `http://127.0.0.1:8787/` no celular.
- Um watcher em segundo plano reaplica `adb reverse` automaticamente caso o cabo desconecte e reconecte.

### 4. Visual dedicado em tela cheia
- Toque em **`FS`** na barra superior para tela cheia, ou use o menu **`⋮` → Adicionar à tela inicial** no Chrome do Android para abrir sem barra de endereço.
- Toque em **`▲`** para recolher a barra superior.

---

## Endpoints e Variáveis

| Endpoint | Método | Descrição |
| :--- | :--- | :--- |
| `/` | `GET` | Aplicação web do painel |
| `/api/metrics` | `GET` | Último snapshot JSON normalizado dos sensores |
| `/api/stream` | `GET` | Stream SSE (*Server-Sent Events*) ao vivo (~1s) |
| `/api/theme` | `POST` | Sincroniza `theme`, `bg`, `accent`, `fontScale` ou `orientation` |
| `/api/device` | `POST` | Aplica ajustes ADB opcionais (`density`, `size`, `brightness`) |

Variáveis de ambiente: `PORT` (padrão `8787`) e `HOST` (padrão `127.0.0.1`, ou `0.0.0.0` com `-Lan`).

---

## Testes

```powershell
npm test
```

## Licença

[MIT](LICENSE)
