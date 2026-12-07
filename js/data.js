/* Rede Segura · dados fictícios do protótipo (Porto Alegre).
   Tudo aqui é inventado para o teste com usuários, exceto o Ambulatório Trans,
   que segue a ficha pública usada desde a Sprint 1. */

const ESPECIALIDADES = ['Endocrinologia', 'Psicologia', 'Gineco / Uro', 'Fonoaudiologia', 'Jurídico'];
const CONVENIOS = ['IPE Saúde', 'Unimed', 'Cassi', 'Bradesco Saúde'];

/* crit: [sim, total] por critério. pos: posição do pino no mapa (área 412×583). */
const LUGARES = [
  {
    id: 'ana', tipo: 'prof', nome: 'Dra. Ana Souza', iniciais: 'AS',
    esp: ['Endocrinologia'], registro: 'Endocrinologista · CRM-RS 00000',
    convenios: ['IPE Saúde', 'Unimed'], preco: 'particular R$ 250',
    km: 3.2, online: false, endereco: 'R. Exemplo, 100 · Centro', horario: 'Seg a sex · 8h às 17h',
    avals: 12, indicaria: 11,
    crit: { nome: [12, 12], pron: [11, 12], laudo: [12, 12], invas: [11, 12] },
    whatsapp: '(51) 9 9999-0000', tel: '(51) 3333-0000', site: 'agenda.exemplo.com.br',
    pos: { x: 120, y: 110 }
  },
  {
    id: 'amb', tipo: 'sus', nome: 'Ambulatório Trans · SUS', nomeLongo: 'Ambulatório Trans · Porto Alegre',
    esp: ['Endocrinologia', 'Psicologia', 'Gineco / Uro'],
    km: 4, selo: 'oficial', resumo: 'Gratuito · residentes de Porto Alegre',
    oferece: ['psicologia', 'hormonização', 'cirurgias (encaminha)', 'exames', 'grupos'],
    pos: { x: 300, y: 190 }
  },
  {
    id: 'bruno', tipo: 'prof', nome: 'Dr. Bruno Lima', iniciais: 'BL',
    esp: ['Psicologia'], registro: 'Psicólogo · CRP 07/00000',
    convenios: [], preco: 'particular R$ 150',
    km: null, online: true, endereco: 'Atendimento online', horario: 'Ter e qui · 18h às 21h',
    avals: 2, indicaria: 2,
    crit: { nome: [2, 2], pron: [2, 2], laudo: [2, 2], invas: [2, 2] },
    whatsapp: '(51) 9 8888-0000', tel: '(51) 3222-0000', site: 'brunolima.exemplo.com.br',
    pos: { x: 60, y: 260 }
  },
  {
    id: 'carla', tipo: 'prof', nome: 'Dra. Carla Mendes', iniciais: 'CM',
    esp: ['Endocrinologia'], registro: 'Endocrinologista · CRM-RS 11111',
    convenios: ['Unimed', 'Bradesco Saúde'], preco: 'particular R$ 320',
    km: 6.8, online: false, endereco: 'Av. Ipiranga, 2000 · Partenon', horario: 'Seg, qua e sex · 9h às 16h',
    avals: 7, indicaria: 5,
    crit: { nome: [6, 7], pron: [5, 7], laudo: [7, 7], invas: [5, 7] },
    whatsapp: '(51) 9 7777-0000', tel: '(51) 3444-0000', site: 'clinicamendes.exemplo.com.br',
    pos: { x: 250, y: 420 }
  },
  {
    id: 'paulo', tipo: 'prof', nome: 'Dr. Paulo Reis', iniciais: 'PR',
    esp: ['Endocrinologia'], registro: 'Endocrinologista · CRM-RS 22222',
    convenios: ['IPE Saúde', 'Cassi'], preco: 'particular R$ 280',
    km: 9.5, online: false, endereco: 'R. Dr. Flores, 300 · Centro', horario: 'Ter a sex · 13h às 18h',
    avals: 3, indicaria: 2,
    crit: { nome: [2, 3], pron: [2, 3], laudo: [3, 3], invas: [3, 3] },
    whatsapp: '(51) 9 6666-0000', tel: '(51) 3555-0000', site: 'paulo.exemplo.com.br',
    pos: { x: 40, y: 470 }
  },
  {
    id: 'julia', tipo: 'prof', nome: 'Dra. Júlia Rocha', iniciais: 'JR',
    esp: ['Gineco / Uro'], registro: 'Ginecologista · CRM-RS 33333',
    convenios: ['IPE Saúde'], preco: 'particular R$ 260',
    km: 5.1, online: false, endereco: 'R. Ramiro Barcelos, 900 · Bom Fim', horario: 'Seg a qui · 8h às 12h',
    avals: 9, indicaria: 9,
    crit: { nome: [9, 9], pron: [9, 9], laudo: [8, 9], invas: [9, 9] },
    whatsapp: '(51) 9 5555-0000', tel: '(51) 3666-0000', site: 'juliarocha.exemplo.com.br',
    pos: { x: 200, y: 60 }
  },
  {
    id: 'lucia', tipo: 'prof', nome: 'Ana Lúcia Prado', iniciais: 'AP',
    esp: ['Psicologia'], registro: 'Psicóloga · CRP 07/11111',
    convenios: ['IPE Saúde'], preco: 'particular R$ 180',
    km: 2.4, online: true, endereco: 'R. Fernandes Vieira, 50 · Bom Fim', horario: 'Seg a sex · 14h às 20h',
    avals: 6, indicaria: 6,
    crit: { nome: [6, 6], pron: [6, 6], laudo: [6, 6], invas: [6, 6] },
    whatsapp: '(51) 9 4444-0000', tel: '(51) 3777-0000', site: 'analucia.exemplo.com.br',
    pos: { x: 160, y: 300 }
  },
  {
    id: 'juridico', tipo: 'ong', nome: 'Coletivo Jurídico Trans POA', selo: 'confirmado',
    esp: ['Jurídico'], km: 1.8, resumo: 'ONG / coletivo · gratuito',
    oferece: ['retificação de nome', 'orientação jurídica'],
    pos: { x: 330, y: 80 }
  },
  {
    id: 'bia', tipo: 'prof', nome: 'Bia Nunes', iniciais: 'BN',
    esp: ['Fonoaudiologia'], registro: 'Fonoaudióloga · CRFa 7-00000 · Canoas',
    convenios: ['IPE Saúde'], preco: 'particular R$ 200',
    km: 32, online: false, endereco: 'Av. Guilherme Schell, 500 · Canoas', horario: 'Qua e sex · 8h às 17h',
    avals: 5, indicaria: 5,
    crit: { nome: [5, 5], pron: [5, 5], laudo: [5, 5], invas: [5, 5] },
    whatsapp: '(51) 9 3333-0000', tel: '(51) 3888-0000', site: 'bianunes.exemplo.com.br',
    pos: { x: 380, y: 540 }
  }
];

/* Coletivo que "a pessoa usuária" adicionou antes (aparece em Perfil › Serviços que adicionei). */
const COLETIVO_SEMENTE = {
  id: 'coletivo', tipo: 'ong', nome: 'Coletivo Transmasculino POA', selo: 'comunitario',
  esp: [], km: 1.2, resumo: 'ONG / coletivo · gratuito',
  endereco: 'R. da República, 575 · Cidade Baixa', comoEntrar: '',
  oferece: [], confirmacoes: 0, adicionadoEm: 'out/2026', meu: true,
  pos: { x: 340, y: 300 }
};

const CRITERIOS = [
  { k: 'nome', label: 'Usou o nome social', pergunta: 'Usou seu nome social?', resumo: 'Nome social' },
  { k: 'pron', label: 'Usou os pronomes corretos', pergunta: 'Usou seus pronomes corretos?', resumo: 'Pronomes' },
  { k: 'laudo', label: 'Não exigiu laudo sem necessidade', pergunta: 'Exigiu laudo sem necessidade?', resumo: 'Laudo sem necessidade', invertido: true },
  { k: 'invas', label: 'Não fez perguntas invasivas', pergunta: 'Fez perguntas invasivas?', resumo: 'Perguntas invasivas', invertido: true },
  { k: 'indica', label: '', pergunta: 'Você indicaria para outra pessoa trans?', resumo: 'Indicaria', opcoes: ['Sim', 'Não', 'Talvez'] }
];

const OFERTAS = ['Hormonização', 'Psicologia', 'Grupos de apoio', 'Jurídico', 'Cirurgias', 'Outro'];

const CIDADES = [
  { nome: 'Porto Alegre', ativa: true },
  { nome: 'Canoas', ativa: false },
  { nome: 'Caxias do Sul', ativa: false },
  { nome: 'Pelotas', ativa: false },
  { nome: 'Santa Maria', ativa: false }
];
