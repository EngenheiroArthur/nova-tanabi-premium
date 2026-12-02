# App

React + Vite, empacotado com Capacitor para Android e iOS, e como PWA para computador.

```
npm install
VITE_API_URL=http://localhost:8080 npm run dev   # usa a API do servidor
npm run build
npx cap add android   # cria o projeto Android (precisa do Android Studio)
npx cap add ios       # cria o projeto iOS (precisa de Mac ou build em nuvem)
```

Telas: Resultado (último sorteio e conferência), Estudos (painel das dezenas e ciclos), Filtros (codinome e cobertura, cadeado no plano grátis), Jogos (cartão com fixas e fora, tolerância, matriz) e Conta (plano e assinatura).

Ainda falta: login com Supabase, compra pelo RevenueCat (Apple e Google), salvar cartões e notificação de resultado. Para testar sem login, `VITE_DEV_TOKEN` aceita um token gerado com o segredo do servidor local.
