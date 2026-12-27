// Endereço do servidor do Faminto (Supabase). Não há chave secreta no site.
window.FAMINTO_API = 'https://jrhvtrhyelruekznvefq.supabase.co/functions/v1/faminto';
// Roda o servidor na mesma região do banco: cada consulta deixa de atravessar o continente
window.FAMINTO_REGIAO = 'forceFunctionRegion=us-east-1';
await import('./app.js');
