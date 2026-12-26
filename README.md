# Mobile Sensor

**Português** | [English](README.en.md)

Transforme qualquer smartphone (Android ou iPhone) em um **console dedicado de telemetria de hardware, especificações e inventário de periféricos** em tempo real (~1 Hz via SSE), conectado via **Wi-Fi / Rede Local (QR Code)** ou **cabo USB (`adb reverse`)**.

- **Front-end em Svelte 5 + TypeScript + Vite + Tailwind CSS v4:** Atualizações reativas diretas no DOM sem Virtual DOM e barras aceleradas por GPU (`transform: scaleX/scaleY`), mantendo celulares antigos ou modernos frios e fluidos em uso 24/7.
- **Multiplataforma (Windows prioritário + Linux nativo):**
  - **Windows:** Coletor em 3 camadas combinando **LibreHardwareMonitor HTTP (`:8085`)** + **bridge persistente em memória `LibreHardwareMonitorLib.dll`** + **Windows CIM / Registro / EDID (`WmiMonitorID`) / `nvidia-smi`** + botão de elevação **UAC Administrador em 1 clique** para destravar sensores físicos de die da CPU (`Tctl/Tdie`), `Vcore` e `SuperIO` da placa-mãe.
  - **Linux:** Leitura nativa via `/sys/class/hwmon`, `/proc/stat`, `/proc/cpuinfo`, `/proc/meminfo`, `/proc/net/dev`, `/sys/class/dmi`, `lspci`, `lsusb` e `nvidia-smi`.
- **Reconhecimento Automático de Marcas (`simple-icons` offline):** Identifica marcas de CPU, GPU, Placa-Mãe, RAM, SSD/NVMe/HDD, Monitores (EDID), Mouse, Teclado, Headsets, Rede e Smartphones conectados, renderizando seus **SVGs vetoriais oficiais** sem depender de internet/CDN (funciona 100% offline via USB).
- **Reconhecimento Automático do Smartphone & Adaptação de Tela:** Detecta marca, modelo, sistema, resolução e orientação de celulares conectados via Wi-Fi (Client Hints / User-Agent) e USB (`adb shell getprop`), adaptando o layout por *CSS Container Queries* de `320 px` (retrato) a `paisagem` e monitores desktop, com suporte a **Wake Lock (Tela Sempre Acesa)** e **PWA Tela Cheia**.

---

## Arquitetura das 4 Seções

1. **Monitor:** Painel principal em tempo real com CPU (barras individuais por thread + gráfico *Horizon* de 60s com marcação de pico), GPU (Core/HotSpot, VRAM, RPM/PWM do cooler, consumo e gráfico *Horizon* de 60s), Memória RAM/Virtual, Placa-Mãe/Fans, Armazenamento e Rede.
2. **Sensores:** Matriz pesquisável e filtrável por categoria (`Temperatura`, `Carga`, `Frequência`, `Energia & Tensão`, `Ventoinhas`, `Disco & Rede`) com cabeçalho fixo no desktop e empilhamento rotulado automático no celular.
3. **Hardware & Periféricos:** Diretório interativo de **Marcas Reconhecidas** com filtro em 1 clique + ficha técnica completa de Processador, Placa-Mãe/BIOS, Slots DIMM de RAM, GPUs (VRAM 64-bit real), Discos Físicos, Monitores (EDID) e Periféricos USB/HID/Áudio/Bluetooth.
4. **Smartphone:** QR Code SVG local para conexão Wi-Fi imediata, reconhecimento em tempo real das telas conectadas, status e controles remotos via cabo USB (`adb reverse`, abertura automática no celular, brilho e escala DPI), requisitos e guia passo a passo de instalação PWA.

---

## Requisitos

- **Node.js 18+**
- **No Windows (para temperaturas físicas de CPU/Placa-Mãe/Fans):**
  ```powershell
  winget install LibreHardwareMonitor.LibreHardwareMonitor
  ```
  *(O painel possui botão **Liberar Sensores Admin (UAC)** que configura a porta `8085` e solicita a elevação UAC automaticamente).*
- **Opcional (apenas para modo cabo USB no Android):**
  ```powershell
  winget install Google.PlatformTools
  ```
- **No Smartphone:** Qualquer Android 8.0+ ou iPhone/iPad (iOS 15+) com navegador moderno (Chrome, Safari, Samsung Internet, Firefox, Edge). Nenhum APK é necessário.

---

## Como Executar

```powershell
# Instalar dependências e compilar o front-end Svelte 5
npm install
npm run build

# Iniciar o servidor multiplataforma (escuta em 0.0.0.0:8787 para PC + Wi-Fi LAN + USB ADB)
npm start
```

Ou no Windows via script completo (que também inicia o LibreHardwareMonitor elevado e abre no Android USB se conectado):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1 -Lan
```

---

## Endpoints da API

| Endpoint | Método | Descrição |
| :--- | :--- | :--- |
| `/` | `GET` | Aplicação Svelte 5 compilada (`public/`) |
| `/api/stream` | `GET` | Stream SSE em tempo real (~1 Hz) de métricas e clientes |
| `/api/metrics` | `GET` | Snapshot atual normalizado dos sensores |
| `/api/specs` | `GET` | Inventário completo de hardware, periféricos e marcas (`?refresh=1` força reescaneamento) |
| `/api/phone` | `GET` | URLs LAN, QR Code SVG offline, estado USB ADB e smartphones reconhecidos |
| `/api/client-hello` | `POST` | Registro automático de modelo, marca, viewport e orientação do smartphone conectado |
| `/api/elevate-lhm` | `POST` | Solicita elevação UAC (`-Verb RunAs`) do LibreHardwareMonitor no Windows |
| `/api/open-phone` | `POST` | Abre o painel automaticamente no navegador do Android via USB ADB |
| `/api/device` | `POST` | Ajusta brilho, DPI ou resolução do Android conectado via ADB |

---

## Validação e Testes

```powershell
npm run check   # Verificação de tipos Svelte 5 + TypeScript
npm run build   # Build de produção Vite -> public/
npm test        # Suíte de testes automatizados (sensores, marcas, specs e servidor HTTP/SSE)
```

Para detalhes sobre a arquitetura multiplataforma e o roadmap de empacotamento futuro em binário nativo (Rust / C# .NET 8+), consulte o [ADR 0001](docs/adr/0001-cross-platform-telemetry-architecture.md).

## Licença

[MIT](LICENSE)
