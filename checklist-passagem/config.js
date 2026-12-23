/* GONORTE · Teste 4 · Configuração da página do checklist grátis
   ÚNICO lugar para trocar endereços e dados. Vale para a página de captura,
   a página de obrigado e a política de privacidade.
   A página mora em https://gonorte.com.br/checklist-passagem/ (preparada, ainda não publicada).
   Campo vazio: nada é inventado. O formulário fica sem destino e o rodapé mostra [PREENCHER].
   O pixel da Meta não é configurado aqui: quem carrega é o aviso de cookies do site (assets/consentimento.js). */
window.GN_CONFIG = {
  /* Destino do formulário: rota pública do Manager (ramo feat/checklist-cadastro), que o Caddy do gonorte.com.br
     repassa de /api/checklist-passagem para /api/public/checklist-passagem. Só funciona depois que a rota e o
     Caddy forem publicados; antes disso o envio dá 404. Contrato em LEIA-ME.md, seção "Formulário". */
  formAction: "/api/checklist-passagem",

  /* PDFs do checklist (entram com o build 1.0). */
  pdfCelular: "/checklist-passagem/pdf/antes-de-comprar-a-passagem-celular.pdf",
  pdfA4: "/checklist-passagem/pdf/antes-de-comprar-a-passagem-a4.pdf",

  /* Links fixos */
  instagram: "https://www.instagram.com/somosgonorte/",
  politica: "/checklist-passagem/politica-de-privacidade.html",

  /* Dados da empresa para o rodapé: os mesmos do rodapé do gonorte.com.br (uso confirmado pelo usuário em 23/12/2026). */
  cnpj: "70.001.231/0001-03",
  emailContato: "contato@gonorte.com.br"
};
