# Rede Segura · Protótipo de alta fidelidade (HTML)

Protótipo navegável do *Rede Segura* (INF01043 · IHC · UFRGS · 2026/2). Ele substitui o protótipo em Figma da Sprint 2 e já traz as correções da avaliação heurística (`../sprint3/correcoes-avaliacao-heuristica.md`).

- Feito em HTML, CSS e JavaScript puros, sem instalação nem build.
- Todos os dados são **fictícios**. Fora do teste remoto (abaixo), nada do que se faz no app sai do navegador.

## Como abrir

- **Local:** dê dois cliques em `index.html` (Chrome ou Edge). Precisa de internet só para carregar as fontes (Roboto e Material Symbols).
- **No computador:** o app aparece numa moldura de celular que se ajusta à janela.
- **No celular:** ocupa a tela inteira. Os botões de voltar do navegador e do Android voltam dentro do app.

## Testes com usuários

Há dois jeitos de conduzir as sessões. Nos dois, o painel do moderador e o CSV exportado são os mesmos.

| Modo | Link | Quando usar |
|---|---|---|
| **Presencial** | `?modo=teste` | A pessoa usa o app no seu computador. O painel fica ao lado (Alt+M minimiza). |
| **Remoto · participante** | `?p=P03` | A pessoa abre no **celular dela** e compartilha a tela pelo Meet. Não aparece painel nenhum. |
| **Remoto · moderador** | `?modo=remoto&p=P03` | No seu computador. Controla o celular da pessoa e mostra os dados ao vivo. |

**Como o remoto funciona:**
- O celular registra em silêncio telas, toques, toques fora do alvo, voltas e marcos, e envia para uma planilha Google sua a cada ~2,5 s.
- Os seus comandos chegam ao celular em até ~3 s:
  - Alt+1…5 zera o app e mostra o **cartão da tarefa**; a pessoa toca em **Começar**, e o tempo conta a partir daí;
  - "Mostrar a tarefa de novo";
  - Alt+O, sem internet;
  - Alt+L, reabrir com PIN. Sem PIN criado, não acontece nada e não aparece aviso.
- Se a pessoa recarregar a página, a tarefa continua e nada se perde.
- **Configuração** (uma vez): [coleta/LEIA-ME.md](coleta/LEIA-ME.md). Enquanto `js/config.js` estiver vazio, o modo remoto fica desligado, e o painel avisa.

**Atalhos do painel:**

| Atalho | Ação |
|---|---|
| Alt+1 … Alt+5 | Inicia a tarefa A–E (reinicia o app na Início) |
| Alt+S / Alt+A / Alt+F | Encerra a tarefa: sucesso / sucesso com ajuda / falha |
| Alt+H | Registra uma ajuda dada pelo moderador |
| Alt+O | Liga e desliga "sem internet" |
| Alt+L | Simula reabrir o app (tela de PIN, se houver PIN) |
| Alt+R | Reinicia o app (só presencial) |
| Alt+M | Mostra ou esconde o painel |

- **O que é registrado em cada tarefa:** tempo, toques, toques fora de qualquer alvo, "voltar", telas visitadas e marcos (ex.: `salvou:ana`, `avaliacao_enviada:ana`, `pin_criado`).
- **SEQ (1–7):** é perguntado depois de cada tarefa e registrado no painel.
- **Onde ficam os dados:** no `localStorage` do navegador do moderador, que sobrevive a recarregar a página. No remoto, os eventos do celular também ficam na planilha de coleta.
- **Exportar CSV** baixa dois arquivos, `…-resumo.csv` (uma linha por tarefa) e `…-eventos.csv` (log detalhado). Eles usam `;` e vírgula decimal para abrir direto no Excel em português.
  - O resumo é colado na aba **tarefas** de `../sprint3/dados-avaliacao.xlsx`.
- **Limpar sessão** apaga os registros. Use só depois de exportar.

O procedimento completo está em `../sprint3/roteiro-moderador.md`.

## Publicar na nuvem

**Versão publicada:** https://isaacbc.github.io/rede-segura/ (GitHub Pages, repositório `isaacbc/rede-segura`).
- Sessão presencial: https://isaacbc.github.io/rede-segura/?modo=teste
- Sessão remota: pessoa participante em https://isaacbc.github.io/rede-segura/?p=P01; você em https://isaacbc.github.io/rede-segura/?modo=remoto&p=P01
- Para atualizar: copie os arquivos para o repositório e faça `git push`. O site atualiza em cerca de 1 minuto.

Qualquer hospedagem de arquivos estáticos serve.

- **Netlify Drop:** arraste a pasta `prototipo-html` (ou o `prototipo-rede-segura.zip`) em https://app.netlify.com/drop.
- **GitHub Pages:** suba a pasta para um repositório e ative Settings › Pages.

Se usar outra hospedagem, coloque `?modo=teste` no final do link para as sessões. O Netlify Drop sem conta mostra o selo "Powered by Netlify", que cobre a barra de navegação no celular.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Moldura do celular e camadas (telas, overlays, avisos) |
| `css/app.css` | Tokens Material 3 "Teal LT" e componentes |
| `js/data.js` | Dados fictícios: profissionais, serviços, critérios, convênios |
| `js/app.js` | Estado, roteador com pilha de histórico, telas H01–H22 / E1–E3 e overlays |
| `js/config.js` | Endereço da planilha de coleta do teste remoto |
| `js/teste.js` | Modos de teste: painel do moderador, registro silencioso no celular, comandos remotos e exportação CSV |
| `coleta/` | Script da planilha da avaliação (Google Apps Script): coleta remota, montagem do formulário e instruções |

**Mapa das telas** (mesmos códigos do Figma):

| Área | Telas |
|---|---|
| Busca | H01 Início, E3 Carregando, H03 Resultados (lista e mapa; E1 Sem resultados e E2 Sem internet são estados dela), H04 Mapa (aba) |
| Perfis | H05 Perfil profissional, H07 Ficha do Ambulatório (SUS) |
| Avaliação | H08–H09 Avaliar, H10 Avaliação recebida |
| Contribuir | H11–H13 Adicionar serviço, H14 Ficha comunitária |
| Pessoa | H15 Salvos, H16 Perfil e privacidade, H17 Cadastro profissional, H18 Minhas avaliações, H19 Serviços que adicionei |
| Reivindicar | H20–H22 Reivindicar perfil |
