// =====================================================================
// CONFIGURAÇÃO DOS FORMULÁRIOS (Supabase do projeto "preserve-site")
// Onde achar: Supabase › projeto preserve-site › Project Settings › API Keys / Data API
// Cole abaixo, ENTRE AS ASPAS:
//   SUPABASE_URL   -> o "Project URL" (ex.: https://abcdefgh.supabase.co)
//   SUPABASE_CHAVE -> a chave "publishable" (sb_publishable_...) ou "anon public" (eyJ...)
// NUNCA cole aqui a chave "secret" / "service_role".
// =====================================================================
window.PRESERVE_CONFIG = {
  SUPABASE_URL: "https://zalzalyvwmokcwzdpsap.supabase.co",
  SUPABASE_CHAVE: "sb_publishable_s6NA4F9xsW-Ff9cXsHwFXg_-L2n21l5",
  // Sistema "Clube — Gestão de Associados" (lista pública de associados: só nº e nome)
  CLUBE_URL: "https://ysadqucgfbchxvpjmfkv.supabase.co",
  CLUBE_CHAVE: "sb_publishable_R-a1PQ56xMsAoVm9catD0Q__cjs7ogA",

  // false = o pedido de anilhas abre só nos períodos do cronograma (página Anilhas)
  // true  = o formulário de pedido fica sempre aberto
  PEDIDOS_SEMPRE_ABERTO: false
};
