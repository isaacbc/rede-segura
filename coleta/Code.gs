/* Rede Segura · coleta do teste remoto (Google Apps Script ligado a uma planilha).
   Recebe os eventos do celular da pessoa participante e do painel do moderador,
   guarda na aba "eventos" e repassa os comandos do moderador (tarefa, sem internet, reabrir).
   Também monta o formulário da avaliação (TCLE, perfil, pausa e perguntas finais em volta do SUS/UEQ
   do modelo da disciplina) e liga as respostas a esta planilha.
   Instalação: coleta/LEIA-ME.md. */

const FORM_ID = '19QPFjjDVL-B_KpgVe0el3C4oEePhz5CwtUu8-642pTI';   // cópia do formulário (UEQ + SUS)

const ABA = 'eventos';
const COLS = ['recebido_em', 'id', 'n', 'participante', 'origem', 'tarefa', 'tseq', 't_cliente', 'tipo', 'tela', 'overlay', 'alvo'];

function doGet(e) {
  const p = limpar(e.parameter.p);
  const props = PropertiesService.getScriptProperties();
  if (e.parameter.acao === 'estado') {            // o celular pergunta o que fazer (a cada ~2,5 s)
    props.setProperty('visto_' + p, String(Date.now()));
    return json({ ok: true, estado: JSON.parse(props.getProperty('estado_' + p) || 'null') });
  }
  if (e.parameter.acao === 'eventos') {           // o painel do moderador busca os eventos novos do celular
    const desde = Number(e.parameter.desde) || 0;
    const linhas = aba().getDataRange().getValues().slice(1).filter(r => r[3] === p);
    const eventos = linhas.slice(desde).map(r => ({
      id: String(r[1]), n: Number(r[2]), participante: r[3], origem: r[4], tarefa: String(r[5]),
      tseq: String(r[6]), t_cliente: Number(r[7]), tipo: r[8], tela: String(r[9]), overlay: String(r[10]), alvo: String(r[11])
    }));
    return json({ ok: true, total: linhas.length, eventos, visto: Number(props.getProperty('visto_' + p) || 0) });
  }
  return json({ ok: true, servico: 'Rede Segura · coleta' });
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (d.acao === 'estado') {                      // comando do moderador
    PropertiesService.getScriptProperties().setProperty('estado_' + limpar(d.p), JSON.stringify(d.estado || {}));
    return json({ ok: true });
  }
  if (d.acao === 'eventos') {
    const evs = (d.eventos || []).slice(0, 200);
    if (!evs.length) return json({ ok: true, gravados: 0 });
    const agora = new Date();
    const linhas = evs.map(ev => [agora, txt(ev.id), Number(ev.n) || 0, limpar(ev.participante), txt(ev.origem), txt(ev.tarefa),
      Number(ev.tseq) || 0, Number(ev.t_cliente) || 0, txt(ev.tipo), txt(ev.tela), txt(ev.overlay), txt(ev.alvo)]);
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sh = aba();
      sh.getRange(sh.getLastRow() + 1, 1, linhas.length, COLS.length).setValues(linhas);
    } finally { lock.releaseLock(); }
    return json({ ok: true, gravados: linhas.length });
  }
  return json({ ok: false, erro: 'ação desconhecida' });
}

function aba() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ABA);
  if (!sh) {
    sh = ss.insertSheet(ABA);
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    // colunas de texto em formato texto simples: evita que "1/2" vire data ou "=..." vire fórmula
    ['B', 'D', 'E', 'F', 'I', 'J', 'K', 'L'].forEach(c => sh.getRange(c + ':' + c).setNumberFormat('@'));
  }
  return sh;
}
function txt(v) { v = v == null ? '' : String(v).slice(0, 200); return /^[=+\-@]/.test(v) ? ' ' + v : v; }
function limpar(p) { return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ============ Rode UMA vez pelo editor: escolha "configurarTudo" e clique em ▶ Executar ============ */
function configurarTudo() {
  aba();                       // aba "eventos" da coleta remota
  montarFormulario();          // seções novas no formulário
  ligarRespostas();            // respostas do formulário nesta planilha
  listarFormulario();          // aba "formulario" com a estrutura final, para conferência
}
function preparar() { aba(); }

/* ---------- formulário ---------- */
const TCLE = [
  'O Rede Segura é um protótipo de aplicativo, feito para um trabalho da disciplina INF01043 (Interação Humano-Computador, UFRGS, 2026/2, Profa. Carla Maria Dal Sasso Freitas), que ajuda pessoas trans e não binárias a encontrar atendimento de saúde que respeite o nome social, os pronomes e a identidade de gênero. Queremos saber se o aplicativo é fácil de entender e de usar. Quem está sendo avaliado é o aplicativo, não você.',
  'O QUE VOCÊ VAI FAZER (cerca de 30 minutos, por videochamada): responder algumas perguntas sobre você (as pessoais são opcionais); fazer 5 tarefas curtas no protótipo, no seu celular, compartilhando a tela e falando em voz alta o que pensa; responder dois questionários sobre a experiência (SUS e UEQ) e algumas perguntas abertas. As tarefas usam personagens e dados fictícios: você não precisa falar da sua vida, da sua saúde nem da sua identidade.',
  'O QUE SERÁ REGISTRADO: o que você faz no protótipo (telas visitadas, toques e tempo de cada tarefa), enviado para uma planilha do pesquisador; suas respostas a este formulário; anotações do pesquisador sobre o que você diz e faz. Nada do que você digita fora do protótipo é registrado. A gravação da videochamada só acontece se você autorizar abaixo e é opcional.',
  'SEUS DIREITOS: a participação é voluntária, e você pode parar a qualquer momento, sem explicar, e pedir que seus dados sejam descartados. Você pode deixar sem resposta qualquer pergunta. Não há pagamento nem custo; o risco é mínimo (algum cansaço ou desconforto com o tema; se acontecer, avise e a sessão para). Seu nome não aparece nos dados: você é identificado(a) por um código (P01, P02…). Os resultados são apresentados de forma agrupada ou com o código, em sala de aula e no relatório da disciplina; falas podem ser citadas sem identificação. Os dados e gravações são usados só neste trabalho, e as gravações são apagadas ao fim do semestre.'
].join('\n\n');

function montarFormulario() {
  const form = FormApp.openById(FORM_ID);
  removerTentativaIncompleta(form);
  const originais = form.getItems();
  if (originais.some(i => i.getTitle() === 'Código do participante')) throw new Error('O formulário já foi montado (já existe "Código do participante"). Nada foi alterado.');

  form.setTitle('Rede Segura · Avaliação com usuários');
  form.setDescription('Trabalho da disciplina INF01043 · Interação Humano-Computador · UFRGS · 2026/2. Responda no seu ritmo; o pesquisador vai orientar cada etapa.');
  form.setCollectEmail(false);
  form.setConfirmationMessage('Obrigado pela participação! Suas respostas foram registradas de forma anônima.');

  const frente = [];
  const add = (item) => { frente.push(item); return item; };

  // Seção 1 · TCLE (primeira seção do formulário)
  add(form.addSectionHeaderItem().setTitle('Termo de consentimento livre e esclarecido').setHelpText(TCLE));
  add(form.addTextItem().setTitle('Código do participante').setHelpText('O pesquisador informa (ex.: P03).').setRequired(true)
    .setValidation(FormApp.createTextValidation().setHelpText('Use o formato P01, P02…').requireTextMatchesPattern('[Pp][0-9]{2}').build()));
  const aceite = add(form.addMultipleChoiceItem().setTitle('Você aceita participar?').setRequired(true));
  aceite.setChoices([
    aceite.createChoice('Li e entendi as informações e aceito participar', FormApp.PageNavigationType.CONTINUE),
    aceite.createChoice('Não aceito', FormApp.PageNavigationType.SUBMIT)
  ]);
  add(form.addMultipleChoiceItem().setTitle('Gravação da videochamada (tela e áudio)').setRequired(true).setChoiceValues(['Autorizo', 'Não autorizo']));

  // Seção 2 · Sobre você
  add(form.addPageBreakItem().setTitle('Sobre você').setHelpText('Todas as perguntas desta seção são opcionais. Elas servem só para descrever o grupo de pessoas que participou.'));
  add(form.addMultipleChoiceItem().setTitle('Idade').setChoiceValues(['18–24', '25–34', '35–44', '45 ou mais', 'Prefiro não dizer']));
  add(form.addCheckboxItem().setTitle('Como você descreve sua identidade de gênero?')
    .setChoiceValues(['Mulher trans / travesti', 'Homem trans', 'Pessoa não binária', 'Mulher cis', 'Homem cis', 'Prefiro não dizer']).showOtherOption(true));
  add(form.addMultipleChoiceItem().setTitle('Onde você mora?').setChoiceValues(['Porto Alegre', 'Região metropolitana de POA', 'Interior do RS', 'Outro estado']));
  add(form.addCheckboxItem().setTitle('Como você costuma ser atendido(a) quando precisa de saúde?').setChoiceValues(['SUS', 'Plano de saúde', 'Particular', 'Prefiro não dizer']));
  add(form.addMultipleChoiceItem().setTitle('Com que frequência você procura atendimento de saúde?').setChoiceValues(['Mais de uma vez por mês', 'Algumas vezes por ano', 'Uma vez por ano ou menos']));
  add(form.addMultipleChoiceItem().setTitle('Você já usou algum app ou site para encontrar médico(a) ou serviço de saúde?')
    .setHelpText('Ex.: app do plano, Doctoralia, Google Maps').setChoiceValues(['Nunca', 'Uma ou duas vezes', 'Com frequência']));
  add(form.addMultipleChoiceItem().setTitle('Você já passou por constrangimento num atendimento de saúde por causa da sua identidade de gênero?')
    .setChoiceValues(['Sim', 'Não', 'Não se aplica', 'Prefiro não dizer']));
  add(form.addScaleItem().setTitle('Quanto você usa o celular no dia a dia?').setBounds(1, 5).setLabels('Muito pouco', 'O tempo todo'));

  // Seção 3 · Pausa (a pessoa para aqui e faz as tarefas)
  add(form.addPageBreakItem().setTitle('Pare aqui 🙂').setHelpText('Avise o pesquisador. Agora você vai fazer as tarefas no protótipo, no celular. Só continue o formulário quando ele pedir.'));

  // Seção 4 · início do SUS/UEQ do modelo (se o modelo não começar com uma quebra de seção)
  if (!originais.length || originais[0].getType() !== FormApp.ItemType.PAGE_BREAK) {
    add(form.addPageBreakItem().setTitle('Sobre a experiência').setHelpText('Pense em tudo o que você fez no aplicativo hoje. Responda com a primeira impressão, sem pensar muito. Não há resposta certa.'));
  }
  frente.forEach((item, i) => form.moveItem(item.getIndex(), i));   // moveItem aceita (índice, índice)

  // Seção final · Para terminar
  form.addPageBreakItem().setTitle('Para terminar');
  form.addParagraphTextItem().setTitle('O que você mais gostou no aplicativo?');
  form.addParagraphTextItem().setTitle('O que foi mais difícil, confuso ou estranho?');
  form.addMultipleChoiceItem().setTitle('Se o Rede Segura existisse de verdade, você usaria?').setChoiceValues(['Sim', 'Talvez', 'Não', 'Não se aplica a mim']);
  form.addMultipleChoiceItem().setTitle('Você indicaria para alguém?').setChoiceValues(['Sim', 'Talvez', 'Não']);
  form.addParagraphTextItem().setTitle('Quer deixar mais algum comentário?');
}

/* ============ Ajustes depois da montagem: escolha "ajustarFormulario" e clique em ▶ Executar ============
   1. Dá título aos 26 itens do UEQ do modelo (eram escalas sem título: viravam "Coluna 12…37" nas respostas).
   2. Põe a seção "Para terminar" antes de "Chegamos ao final!" (do modelo).
   3. Remove a pergunta repetida "Quer deixar mais algum comentário?" (o modelo já tem uma no final).
   Pode rodar mais de uma vez: o que já estiver ajustado fica como está. */
function ajustarFormulario() {
  const form = FormApp.openById(FORM_ID);
  let n = 0;
  form.getItems(FormApp.ItemType.SCALE).forEach(it => {
    const s = it.asScaleItem();
    if (s.getUpperBound() !== 7) return;                 // só os itens do UEQ (1–7)
    n++;
    if (!it.getTitle().trim()) s.setTitle(n + '. ' + s.getLeftLabel().trim() + ' ↔ ' + s.getRightLabel().trim());
  });
  const repetida = form.getItems().find(it => it.getTitle() === 'Quer deixar mais algum comentário?');
  if (repetida) form.deleteItem(repetida);
  const itens = form.getItems();
  const iFinal = itens.findIndex(it => it.getType() === FormApp.ItemType.PAGE_BREAK && it.getTitle().trim() === 'Chegamos ao final!');
  const iPT = itens.findIndex(it => it.getType() === FormApp.ItemType.PAGE_BREAK && it.getTitle() === 'Para terminar');
  if (iFinal >= 0 && iPT > iFinal) {
    let fimPT = iPT + 1;                                 // a seção vai até a próxima quebra ou o fim
    while (fimPT < itens.length && itens[fimPT].getType() !== FormApp.ItemType.PAGE_BREAK) fimPT++;
    for (let k = 0; k < fimPT - iPT; k++) form.moveItem(iPT + k, iFinal + k);
  }
  listarFormulario();
  Logger.log('UEQ: ' + n + ' itens; seção final reordenada: ' + (iFinal >= 0 && iPT > iFinal));
}

/* Restaura o texto do TCLE na descrição do primeiro bloco do formulário. Escolha "restaurarTCLE" › ▶ Executar. */
function restaurarTCLE() {
  const form = FormApp.openById(FORM_ID);
  const it = form.getItems(FormApp.ItemType.SECTION_HEADER).find(i => i.getTitle() === 'Termo de consentimento livre e esclarecido');
  if (!it) throw new Error('Bloco do TCLE não encontrado.');
  it.asSectionHeaderItem().setHelpText(TCLE);
  listarFormulario();
  Logger.log('TCLE restaurado (' + TCLE.length + ' caracteres).');
}

/* Se uma execução anterior parou no meio, as seções novas ficaram no FIM do formulário, a partir do
   cabeçalho do TCLE. Apaga só esse trecho final; não mexe nas perguntas do modelo (SUS/UEQ). */
function removerTentativaIncompleta(form) {
  const itens = form.getItems();
  const i = itens.findIndex(it => it.getType() === FormApp.ItemType.SECTION_HEADER && it.getTitle() === 'Termo de consentimento livre e esclarecido');
  if (i <= 0) return;                     // não existe, ou já está no começo (formulário montado)
  for (let k = itens.length - 1; k >= i; k--) form.deleteItem(k);
  Logger.log('Removidos ' + (itens.length - i) + ' itens de uma execução incompleta.');
}

function ligarRespostas() {
  const form = FormApp.openById(FORM_ID);
  try { form.setDestination(FormApp.DestinationType.SPREADSHEET, SpreadsheetApp.getActiveSpreadsheet().getId()); }
  catch (e) { Logger.log('Não foi possível ligar as respostas a esta planilha: ' + e); }
}

/* Escreve a estrutura do formulário na aba "formulario" (para conferir a ordem do UEQ e das seções). */
function listarFormulario() {
  const form = FormApp.openById(FORM_ID);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('formulario') || ss.insertSheet('formulario');
  sh.clear();
  const linhas = [['#', 'tipo', 'título', 'ajuda', 'opções / escala']];
  form.getItems().forEach((it, i) => {
    let opc = '';
    const t = it.getType();
    try {
      if (t === FormApp.ItemType.MULTIPLE_CHOICE) opc = it.asMultipleChoiceItem().getChoices().map(c => c.getValue()).join(' | ');
      else if (t === FormApp.ItemType.CHECKBOX) opc = it.asCheckboxItem().getChoices().map(c => c.getValue()).join(' | ');
      else if (t === FormApp.ItemType.SCALE) { const s = it.asScaleItem(); opc = s.getLowerBound() + ' (' + s.getLeftLabel() + ') … ' + s.getUpperBound() + ' (' + s.getRightLabel() + ')'; }
      else if (t === FormApp.ItemType.GRID) { const g = it.asGridItem(); opc = 'linhas: ' + g.getRows().join(' | ') + ' // colunas: ' + g.getColumns().join(' | '); }
      else if (t === FormApp.ItemType.LIST) opc = it.asListItem().getChoices().map(c => c.getValue()).join(' | ');
    } catch (e) { opc = '(?)'; }
    linhas.push([i + 1, String(t), it.getTitle(), it.getHelpText(), opc]);
  });
  sh.getRange(1, 1, linhas.length, 5).setNumberFormat('@').setValues(linhas);
  sh.setFrozenRows(1);
}
