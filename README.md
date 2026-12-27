# Faminto

App de delivery (cliente, lojista e dono). Telas neste repositório (GitHub Pages); banco e servidor no Supabase (`supabase/`).

## E-mail do "Esqueci minha senha"
No painel do Supabase, em Edge Functions > Secrets, cadastre:
- `BREVO_API_KEY` (ou `RESEND_API_KEY`)
- `EMAIL_REMETENTE`: o e-mail remetente verificado no provedor

Nunca grave chaves dentro deste repositório.
