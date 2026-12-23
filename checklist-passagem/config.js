/* GONORTE · Teste 4 · Configuração da página do checklist grátis
   ÚNICO lugar para trocar endereços e dados. Vale para a página de captura,
   a página de obrigado e a política de privacidade.
   A página mora em https://gonorte.com.br/checklist-passagem/ (preparada, ainda não publicada).
   Campo vazio: nada é inventado. O formulário fica sem destino e o rodapé mostra [PREENCHER].
   O pixel da Meta não é configurado aqui: quem carrega é o aviso de cookies do site (assets/consentimento.js). */
window.GN_CONFIG = {
  /* Destino do formulário. A política de segurança do gonorte.com.br só aceita envio para o próprio domínio
     (form-action 'self'), então o destino precisa ser um caminho como /api/... no Caddy.
     O que o destino precisa fazer está em LEIA-ME.md, seção "Formulário". */
  formAction: "",

  /* PDFs do checklist (entram com o build 1.0). */
  pdfCelular: "/checklist-passagem/pdf/antes-de-comprar-a-passagem-celular.pdf",
  pdfA4: "/checklist-passagem/pdf/antes-de-comprar-a-passagem-a4.pdf",

  /* Links fixos */
  instagram: "https://www.instagram.com/somosgonorte/",
  politica: "/checklist-passagem/politica-de-privacidade.html",

  /* Dados da empresa para o rodapé. O gonorte.com.br mostra CNPJ 70.001.231/0001-03 e contato@gonorte.com.br:
     preencher depois que o usuário confirmar que é a mesma empresa. */
  cnpj: "",
  emailContato: ""
};
