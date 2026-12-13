# Odyss · Atendimento Ágil (QR Code) — Prompt revisado

> Versão consolidada com as respostas do cliente (12/12/2026), as regras de negócio que faltavam e os problemas previstos já resolvidos.
> Este é o prompt usado para gerar o protótipo deste repositório. Dá para reaproveitá-lo para gerar outras versões.

---

## 1. Contexto

- **Odyss** é quem desenvolve (Odyss // Ferramentas Digitais). **Hangar 08** é o primeiro cliente: um bar com identidade vermelho, dourado e preto (bola 8 com asas).
- Por enquanto o sistema atende **um único estabelecimento** (sem multi-bar). O código não deve impedir a expansão depois.
- **Entrega:** protótipo funcional, pronto para subir no **GitHub** e ligar no **Supabase**. Sem Supabase configurado, ele roda em **modo demonstração**: dados no navegador e sincronização em tempo real entre abas.
- **Visual:** moderno, sofisticado e futurista, com o efeito **glitch** dos projetos Odyss (Konstruct/Kimera): texto com fatias deslocadas em ciano e magenta, flicker e sombra RGB. O tema é escuro e usa as cores do Hangar. Precisa agradar a todos os públicos: o glitch só aparece nos títulos, o texto fica grande e com alto contraste, os alvos de toque são grandes e o sistema respeita `prefers-reduced-motion`.
- **Fontes:** Chakra Petch (títulos), JetBrains Mono (números e tags) e a fonte do sistema (texto corrido).

## 2. Perfis e telas

| Tela | Quem usa | Acesso |
|---|---|---|
| Cliente (`?m=TOKEN`) | Cliente na mesa, pelo celular | Só pelo QR Code, sem login e sem dados pessoais (LGPD) |
| Garçom (`?v=garcom`) | Garçons, no celular próprio ou do bar, iPhone ou Android | Login do estabelecimento + nome + PIN de 4 dígitos |
| Painel (`?v=painel`) | Gerente / TV fixa no bar | Login do estabelecimento; responsivo (celular e TV) |
| Admin (`?v=admin`) | Dono / gerente | Login do estabelecimento |

## 3. Fluxo do cliente

1. **Abertura (QR):** reconhece a mesa, mostra a logo do Hangar 08 e a tag `MESA XX • NA ÁREA`, uma frase de topo sorteada e o **botão gigante** (bola 8 com as asas da logo; o cliente **mantém pressionado por 3 segundos** e a bola enche de dourado, o que também evita toques sem querer) com o rótulo sorteado (CHAMAR A TROPA / CHAMAR O GARÇOM / PRECISO DE AJUDA) e o subtexto correspondente. No rodapé há um atalho discreto "Só quero dar uma espiada no cardápio", que leva a um **link externo** de outra plataforma.
2. **Direcionamento:** 3 escolhas grandes. Cada uma tem um nome claro e um apelido divertido:
   - Bebida com álcool · **OS TRABALHOS** (dourado)
   - Sem álcool · **DE BOA NA LAGOA** (ciano)
   - Comida · **ME SALVA, TÔ COM FOME** (vermelho). Quando a frase sorteada for "Bob mood", o botão ganha as **cores do reggae** (verde, amarelo e vermelho).
   - O cliente pode marcar **mais de uma** escolha. Também existe "Só chamar, sem categoria".
3. **Espera (cabe numa tela só, sem rolagem):** radar verde estilo caça; quando o garçom aceita, aparece um **ponto vermelho** se aproximando. **Não mostra cronômetro ao cliente** (evita ansiedade). Confirma o chamado ("Sinal enviado! O garçom já tá voando pra sua mesa."). Quando um garçom aceita, a tela mostra **o nome dele**. Logo abaixo aparecem a logo do Hangar e o **carrossel de promoções** com contagem regressiva, e depois o botão **JÁ FUI ATENDIDO, VLW DEMAIS**, com o feedback "Boa! Aproveita a noite." (tela simples, sem efeitos de comemoração).
4. **Rodapé:** logo da Odyss, mensagem de assinatura e link para o site da Odyss (os dois editáveis no admin).
5. Não há cardápio digital e não há pedido de conta neste fluxo.

**Frases:** cada tela sorteia uma frase por visita, sem repetir a última que a pessoa viu. As frases não piscam nem trocam enquanto a pessoa lê.

## 4. Regras do chamado

- **Status:** `aberto` → `aceito` (por qual garçom) → `concluído` | `expirado` | `cancelado`.
- **Um chamado ativo por mesa.** Se o cliente toca de novo, as categorias novas entram no chamado que já existe e a tela mostra "seu chamado já está na fila".
- **Aceite simultâneo:** a gravação é atômica (`update ... where status = 'aberto'`). Só um garçom ganha; o outro vê "Fulano já pegou essa".
- **Soltar:** o garçom pode devolver o chamado. Ele volta como `aberto` para todos e mantém o horário original, sem perder a posição na fila.
- **Fechamento automático:** **5 minutos** depois do aceite (configurável). O chamado também fecha quando o cliente toca em "JÁ FUI ATENDIDO" ou quando o garçom finaliza.
- **Chamado esquecido:** um chamado aberto e não aceito expira depois de 30 minutos (configurável) e fica registrado como `expirado` nas métricas.
- **Hierarquia da fila:** o maior tempo de espera fica primeiro. Comida **não** tem prioridade.
- **Cores por tempo:** verde até 2 min, amarelo até 5 min e vermelho acima disso (configurável).

## 5. Garçom

- Todos os garçons veem todas as mesas (não há setores).
- Um **alerta em tela cheia** com o número da mesa aparece para todos e toca som, vibra e pisca. Ele **some para todos** assim que um garçom toca em **VOU ATENDER**.
- **Wake Lock** mantém a tela acesa durante o turno.
- O card mostra o número da mesa, a categoria (ícone e cor), o tempo de espera e o botão VOU ATENDER.
- Em "Meus atendimentos" ficam os chamados aceitos pelo garçom, com as ações **Concluir** e **Soltar**.

## 6. Painel do estabelecimento

- Fila em tempo real (aberto e em atendimento) com contador de tempo e cores por faixa.
- Modo TV em tela cheia e modo celular.
- **Métricas:** tempo médio de resposta (abertura → aceite), tempo médio de atendimento, chamados por garçom, horário de pico, categorias e histórico por dia.

## 7. Admin

- **QR Codes:** criação em lote (ex.: 1 a 40), nome livre ("Mesa 12", "Bistrô 3", "Área Externa 5"), ativar/desativar, **regenerar token** (invalida o QR antigo) e impressão/PDF dos displays de mesa com a logo e uma frase.
- **Promoções:** nome, descrição, foto (recorte automático 4:3 e compressão), preço antigo, preço novo, tipo "atração" (sem preço), início e fim **ou** recorrência (dias da semana e horário, inclusive janelas que passam da meia-noite). Várias promoções ativas viram carrossel. A contagem regressiva fica em HH:MM:SS, ganha destaque quando falta menos de 1 h, e a promoção some sozinha quando expira.
- **Equipe:** garçons com PIN.
- **Ajustes:** nome do bar, link do cardápio, endereço público do site (base dos QR), mensagem e link da Odyss, tempos de fechamento e cores.

## 8. Problemas previstos e como foram resolvidos

| # | Problema | Solução no protótipo |
|---|---|---|
| 1 | QR fotografado e usado de casa para mandar chamados falsos | Token aleatório por mesa. O admin **regenera** o token e o QR antigo morre na hora. A mesa desativada mostra "chama o garçom". |
| 2 | Dois garçons aceitam ao mesmo tempo | Aceite atômico no banco (RPC `staff_accept` com `where status='aberto'`). Na demo, Web Locks. Quem perde recebe aviso com o nome de quem ganhou. |
| 3 | Cliente aperta várias vezes | Um chamado ativo por mesa. O botão fica travado enquanto envia, e as novas categorias são mescladas ao chamado existente. |
| 4 | Celular do cliente com sinal ruim | Fila local com nova tentativa automática e aviso "Sem sinal, tentando de novo". O chamado fica salvo no aparelho e sobrevive a um recarregamento da página. |
| 5 | Relógio do celular errado (contadores negativos) | Toda resposta traz `server_now`, e os contadores usam a diferença entre o relógio do servidor e o do aparelho. |
| 6 | iPhone não toca som sem toque do usuário e não vibra | O turno começa com o botão "Ativar alertas", que libera o áudio, o Wake Lock e as notificações. No iPhone o alerta é visual e sonoro; a vibração só funciona no Android. |
| 7 | Celular do garçom bloqueado não recebe alerta | O protótipo mantém a tela acesa (Wake Lock) e repete o som enquanto houver chamado sem dono. Push com a tela bloqueada fica para a fase 2: PWA + Web Push via Edge Function. No iPhone, o push exige instalar o app na tela inicial (iOS 16.4+). |
| 8 | Ninguém aceita o chamado | Ele fica vermelho, o som repete a cada 20 s e, depois de 30 min, expira e conta nas métricas. |
| 9 | Cliente esquece de tocar em "Já fui atendido" | Fechamento automático 5 min depois do aceite. O garçom também pode concluir. |
| 10 | QR impresso com endereço errado (localhost/prévia) | O admin tem o campo "Endereço público" e avisa quando o endereço parece de teste. |
| 11 | Promoção que vira a madrugada (22h–02h) | A recorrência entende janelas que cruzam a meia-noite. |
| 12 | Foto de promoção pesada ou fora de proporção | Recorte automático 4:3 e compressão para JPEG de até ~1200 px antes de enviar. |
| 13 | Cliente vê dados de outras mesas pela API | O cliente só acessa funções RPC que exigem o token da mesa. As tabelas ficam fechadas por RLS para anônimos. |
| 14 | Efeitos pesados em celular simples | Animações em CSS (transform/opacity), sem vídeo, com `prefers-reduced-motion` respeitado. |
| 15 | Abrir o `index.html` com duplo clique | Scripts clássicos (sem módulos ES), então a demo funciona até em `file://`. |
| 16 | Frase sorteada trocando enquanto a pessoa lê | Uma frase por visita, sem repetir a anterior (guardada na sessão). |

## 9. Técnico

- Front-end estático: HTML + CSS + JavaScript puro, sem build. Publicável no GitHub Pages, Vercel ou Netlify.
- Supabase: Postgres + RLS + RPC `security definer` + Realtime (equipe) + Storage (fotos) + `pg_cron` (fechamento automático).
- A equipe entra com o login do estabelecimento (Supabase Auth, e-mail e senha) e cada garçom se identifica pelo PIN.
- O cliente não faz login e o sistema não guarda dados pessoais dele (LGPD).
