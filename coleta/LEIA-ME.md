# Planilha da avaliação: configuração (uma vez, cerca de 10 min)

Uma única planilha Google concentra tudo:
- os eventos do teste remoto (aba `eventos`), enviados pelo celular da pessoa e pelo painel do moderador;
- as respostas do formulário (TCLE, perfil, SUS, UEQ, perguntas finais).

Um script (`Code.gs`) faz três coisas:
1. recebe os dados do protótipo;
2. **monta o formulário**, acrescentando as seções da avaliação em volta do SUS/UEQ do modelo;
3. liga as respostas a esta planilha.

## 1. Criar a planilha e colar o script

1. A planilha já existe: [Rede Segura · avaliação](https://docs.google.com/spreadsheets/d/1Jnklt8bDiJsZ2HWSpbGphmWumi7ACmzgl6gRkFkaw0A/edit), com as abas `LEIA-ME` e `eventos`. Se precisar de outra, crie em https://sheets.new.
2. Na planilha, menu **Extensões › Apps Script**.
3. Apague o conteúdo de `Código.gs` e cole todo o conteúdo de [`Code.gs`](Code.gs). Salve (💾).
   - A linha `const FORM_ID = '19QPF…'` já aponta para a sua cópia do formulário.

## 2. Rodar a configuração (uma vez)

1. No topo do editor, escolha a função **`configurarTudo`** e clique em **▶ Executar**.
2. O Google pede autorização: **Revisar permissões** › sua conta › **Avançado** › **Acessar … (não seguro)** › **Permitir**.
   - O aviso de "não seguro" aparece porque o script é seu e não foi verificado pelo Google. Ele mexe só nesta planilha e no formulário.
3. Ao terminar, confira:

| Onde | O que deve aparecer |
|---|---|
| Aba `eventos` | Títulos das colunas da coleta |
| Aba `formulario` | Lista de todas as perguntas, na ordem |
| Aba "Respostas ao formulário 1" | Respostas do formulário |
| Formulário | Seção 1 TCLE → 2 Sobre você → 3 Pare aqui → SUS/UEQ do modelo → Para terminar |

- **Se der erro dizendo que o formulário já foi montado:** é proteção contra duplicar as seções. Nada foi alterado.
- **Se a ligação das respostas falhar:** o formulário já tinha outra planilha de destino. No formulário, vá em **Respostas › ⋮ › Selecionar destino** e escolha esta planilha.

## 3. Publicar como app da Web

1. No Apps Script, clique em **Implantar › Nova implantação**.
2. Na engrenagem ⚙, escolha **App da Web**.
3. Preencha:
   - Descrição: `coleta`
   - **Executar como: Eu**
   - **Quem pode acessar: Qualquer pessoa**
4. Clique em **Implantar** e copie o **URL do app da Web**. Ele termina em `/exec`.
5. Teste: abra esse URL no navegador. Deve aparecer `{"ok":true,"servico":"Rede Segura · coleta"}`.

## 4. Ligar no protótipo

Mande para o Claude o URL `/exec` e o link da planilha. Ele:
- coloca o URL em `js/config.js` e publica;
- confere a estrutura do formulário na aba `formulario`, incluindo a ordem do UEQ.

Ou faça você mesmo, colando o URL em `js/config.js`:

```js
window.REDE_SEGURA_COLETA = 'https://script.google.com/macros/s/AKfy…/exec';
```

## Se mudar o `Code.gs` depois

Use **Implantar › Gerenciar implantações › ✏ › Versão: Nova versão › Implantar**. Assim o URL continua o mesmo.

## Observações

- **Quem pode enviar:** qualquer pessoa com o URL `/exec` consegue enviar dados para a aba `eventos`. Não divulgue o URL. Ao fim da disciplina, arquive a implantação (**Gerenciar implantações › Arquivar**).
- **O que chega na aba `eventos`:** uma linha por evento, com horário, participante (P01…), tarefa, tipo (toque, tela, marco…), tela e alvo tocado. Não há nome nem e-mail.
- **Exportação:** a análise **não** depende da aba `eventos`. O **Exportar CSV** do painel do moderador já baixa o resumo pronto para `dados-avaliacao.xlsx`. A aba é a fonte bruta e serve de cópia de segurança.
