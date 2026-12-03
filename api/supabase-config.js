// Exclusivo da branch de demonstração. Nunca disponibilizar configuração de Supabase.
export default function handler(req,res){res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Demonstração local: conexão remota desativada'});}
