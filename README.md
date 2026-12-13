# Odyss · Atendimento Ágil — Hangar 08

O cliente escaneia o QR da mesa, segura a bola 8 por 3 segundos (ela enche de dourado) e diz o que quer: bebida com álcool, sem álcool ou comida. O garçom recebe um alerta em tela cheia e aceita com um toque. O painel do bar mostra a fila ao vivo e as métricas da noite.

Feito pela **Odyss // Ferramentas Digitais**.

## Telas

| Endereço | Para quem |
|---|---|
| `/?m=TOKEN` | Cliente (é o endereço do QR de cada mesa) |
| `/?v=garcom` | Garçom (PIN de 4 dígitos) |
| `/?v=painel` | Painel do bar: fila ao vivo para TV/celular e métricas |
| `/?v=admin` | QR Codes das mesas, promoções, equipe e ajustes |
| `/` | Apresentação com as três telas lado a lado (modo demonstração) |

## 1. Rodar na sua máquina (modo demonstração)

Sem instalar nada: abra o `index.html` no Chrome. Para o efeito completo, sirva a pasta:

```bash
npx serve .          # ou: python3 -m http.server 8080
```

No modo demonstração os dados ficam **só neste navegador**. As abas conversam entre si em tempo real, então dá para abrir cliente, garçom e painel lado a lado. Os PINs de exemplo são Lucas 1111, Bia 2222, Rafa 3333 e Duda 4444.

## 2. Subir para o GitHub

```bash
git init && git add . && git commit -m "Odyss atendimento ágil"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/odyss-atendimento.git
git push -u origin main
```

Para publicar, escolha uma opção:
- **GitHub Pages:** Settings › Pages › Deploy from branch › `main` / root.
- **Vercel ou Netlify:** importe o repositório. Não precisa de build: é um site estático.

## 3. Ligar o Supabase (produção, vários celulares)

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Em **SQL Editor**, cole e rode o arquivo `supabase/schema.sql` inteiro.
3. Em **Database › Extensions**, ative `pg_cron`. Depois rode a linha comentada `cron.schedule(...)` do fim do schema: é ela que faz o fechamento automático em 5 min.
4. Em **Authentication › Providers › Email**, desligue "Allow new users to sign up". Depois, em **Authentication › Users › Add user**, crie o login do estabelecimento (e-mail e senha). É esse login que a equipe usa nos celulares do bar.
5. Em **Project Settings › API**, copie a *Project URL* e a chave *anon public* para `js/config.js`:
   ```js
   window.ODYSS_CONFIG = { SUPABASE_URL: 'https://xxxx.supabase.co', SUPABASE_ANON_KEY: 'eyJ...' };
   ```
   A chave anon é pública por natureza. Quem protege os dados é o RLS: o cliente só alcança funções que exigem o token da mesa, e o hash do PIN nunca sai do banco.
6. Publique de novo e entre em `/?v=admin` com o login criado. Depois:
   - Em **Ajustes**, preencha o **Endereço público** (ex.: `https://hangar08.vercel.app/`), o link do cardápio, a mensagem e o site da Odyss.
   - Em **Equipe**, cadastre os garçons com PIN.
   - Em **Mesas e QR Codes**, crie as mesas em lote e use **Imprimir displays**. Na impressão, escolha "Salvar como PDF" e ative "Gráficos de fundo".

## Regras de negócio

- Cada mesa tem **um chamado ativo** por vez. Um toque novo soma as categorias ao chamado que já existe.
- O **aceite é atômico**: se dois garçons tocam juntos, só um fica com a mesa e o outro vê quem pegou.
- **Soltar** devolve o chamado à fila sem zerar o tempo de espera.
- O chamado fecha quando o cliente toca em "Já fui atendido", quando o garçom conclui ou, sozinho, **5 min depois do aceite**. Um chamado que ninguém aceita expira em 30 min. Os dois tempos são configuráveis.
- **Cores da fila:** verde até 2 min, amarelo até 5 min e vermelho depois disso.
- As **métricas** consideram que a noite vira às 06:00, então a madrugada conta na noite anterior.
- As **promoções** podem valer por um período ou toda semana em dias e horários definidos, inclusive passando da meia-noite. Quando falta menos de 1 h, a contagem fica em destaque. Ao vencer, a promoção some sozinha.

## Garçom no celular

- Ao começar o turno, o garçom toca em **Começar turno**. Esse toque libera o som e mantém a tela acesa (exigência do iPhone e do Android).
- O iPhone não vibra pelo navegador: lá o alerta é visual e sonoro.
- O app pode ser instalado na tela inicial (Compartilhar › Adicionar à Tela de Início) e abre direto na tela do garçom.
- **Fase 2:** alerta com o celular bloqueado via Web Push. O `sw.js` já trata o evento `push`; falta a Edge Function que envia a notificação quando entra um chamado.

## Estrutura

```
index.html            entrada única (rotas por ?m= e ?v=)
css/app.css           identidade Hangar 08 + glitch Odyss
js/config.js          chaves do Supabase (vazio = demonstração)
js/core.js            textos, ícones, tempo, som, promoções, QR
js/store-demo.js      dados no navegador (demonstração)
js/store-supabase.js  dados no Supabase (produção)
js/views/*.js         cliente, garçom, painel, admin
supabase/schema.sql   tabelas, RLS, funções, tempo real, storage
docs/PROMPT_REVISADO.md  prompt consolidado + problemas previstos
```
