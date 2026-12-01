# Vale das Folhas — Inverno na Aurora

A arte medieval de inverno em `assets/` orienta a apresentação da Vila da Aurora, do Bosque Esmeralda e das Montanhas Congeladas. Os mapas restantes conservam suas identidades de bioma e usam o novo conjunto de criaturas, companheiros e personagens.

A direção visual combina pintura realista, perspectiva em três quartos, madeira e metal desgastados, iluminação azulada e luz âmbar em lanternas e fogueiras. Novas artes de jogo devem manter a silhueta legível na escala da câmera e usar fundo transparente. Para sprites direcionais, alinhe os pés ou a base do objeto entre as vistas.

- `assets/` guarda as referências e as folhas de sprites em resolução original. `public/arte/` contém as imagens WebP e os arquivos editáveis. Após alterá-los, execute `py tools/embutir_arte.py` para atualizar a arte incorporada em `public/index.html`.
- A opção **Ver equipamento 3D** nas ações do jogo exibe o equipamento e as aparências aplicadas ao personagem em um modelo articulado. A opção **Ver personagens ilustrados** volta aos sprites direcionais.
- Os sprites ilustrados têm passadas, preparação de golpes e reações a impactos. Portais, baús, recursos e saques respondem às interações. A trilha acompanha o menu, a vila, a exploração, as masmorras e o combate.
- Em **ESC → Configurações**, ajuste os volumes geral, música, ambiente, efeitos e interface. As abas **Jogo** e **Visual** têm opções de saque, controles, câmera e aparência. O botão **Som** silencia todas as saídas e preserva os níveis escolhidos.
- Os 22 mapas cresceram 70% em largura e comprimento, com os contornos naturais também no minimapa. Todos os destinos e continuações estão acessíveis desde o nível 1. Consulte os níveis recomendados em **Viagem (V)**.
- Os 15 chefes ganham novas fases aos 65% e 30% de vida. Observe os avisos no chão para escapar de anéis, investidas, marcas, áreas persistentes e ondas duplas. As criaturas têm mais vida e dano.
- A mochila tem 72 espaços e uma janela mais larga. O minimapa e os atalhos ocupam uma coluna à direita da tela.
- O **Diário (J)** reúne a campanha, 24 contratos regionais, os portais e a coleção de relíquias. Use **F** nos losangos do minimapa para investigar marcos ou iniciar provas cronometradas. Entregas de materiais são resgatadas com o Ferreiro ou a Alquimista.
- Seis masmorras têm passagens para andares inferiores. Cada continuação tem dois encontros, um guardião e uma relíquia na primeira vitória. A coleção libera três equipamentos no Diário.
- Abra `public/index.html` para jogar solo offline. A arte da partida está incorporada nesse arquivo. Para jogar online, inicie `server.py` e abra `http://localhost:8080`.

## Histórico da versão 7.1 — O Salão dos Guardiões

Reformulação gráfica e artística sobre a versão 6.0. Servidor, dados de mundo, atributos, drops, combate e regras de progressão preservados. A câmera foi rotacionada; a movimentação WASD continua relativa à tela, e a mira utiliza a transformação inversa.

## Visual
- 13 texturas procedurais incorporadas no HTML, com pedra, juntas, veios, desgaste e materiais dos seis biomas.
- Vila e nove dungeons com arquitetura, colunas, frisos, portais, molduras e brasas.
- Modelos das classes, armas, criaturas, pets, vegetação e novos ícones de habilidades.
- Renderização WebGL e alternativa Canvas. Geometria das dungeons gerada sob demanda, cache limitado a duas áreas.
- Sem dependências gráficas externas; o HTML continua funcionando no modo solo offline.

## Atualização
Se já possui a versão 6 online, substitua apenas `public/index.html` e faça o deploy. A configuração e o servidor não mudaram. Faça backup do progresso local antes de substituir arquivos.

## Validação e limitações
As 16 áreas, os quatro modelos de classe e os modelos das criaturas foram carregados em Chromium/Canvas. A transformação de mira foi verificada. Os scripts de dano dos nove chefes e de duas conexões WebSocket passaram. O ambiente não permite validar WebGL ou desempenho em um computador real. A arte é procedural e estilizada, não modelos AAA com texturas PBR ou animação esquelética profissional. As colisões existentes foram mantidas; a arquitetura nova é decorativa.

---

# Vale das Folhas VI — Guardiões (alfa cooperativo)

Esta versão atualiza o cliente e o servidor multiplayer da versão 5.0. O HTML contém o cenário, modelos e interfaces, com materiais, iluminação, terreno e roupas revisados. O visual é 3D estilizado, não fotorrealista; o navegador usa WebGL se disponível e Canvas como alternativa. Até 8 jogadores por sala (limite configurado, não capacidade validada por teste de carga). Salas isoladas pelo código. Não há PvP, contas, ranking ou comércio entre jogadores.

## Novidades da versão 6.0

- Chefes: preparação de ataques protegida contra interrupções repetidas; áreas de dano fixadas no início da preparação; ataques em círculo, cone, linha e no alvo. A vida, dano e velocidade dos monstros foram recalibrados; a fúria aos 50% acelera ataques e aumenta dano, e aos 25% a recuperação fica ainda menor. Dash bem cronometrado e sair do indicador continuam sendo defesas.
- Multiplayer: eventos de dano confirmados pelo servidor já não são descartados por invulnerabilidade visual do cliente. Defesa tem redução máxima de 58%, evitando invulnerabilidade prática por acúmulo de defesa. Atributos ainda dependem do cliente; não constitui anticheat.
- Mercado: venda de comuns/incomuns ou todos os itens não protegidos da mochila, com confirmação e total em moedas. Use Proteger item no inventário/comerciante. Equipados, itens protegidos e itens armazenados não entram na venda em lote.
- Banco: 60 espaços visíveis, depósito/retirada individual ou em lote; respeita o limite de 24 da mochila. Acesso pelo Banqueiro ou pelo botão no inventário na vila. Armazém inicialmente vazio, compartilha o save local entre classes; não é um banco na nuvem.
- Gráficos: iluminação direcional com brilho especular, textura procedural, maior detalhe de curvas, terreno, arquitetura, cabelos e roupas dos NPCs, roupas e silhuetas de classe. A arte original dos monstros permanece como opção. A aparência real depende da renderização do dispositivo.

## Atualizar hospedagem existente

Substitua `public/index.html`, `server.py` e `world.json` juntos pelos arquivos deste pacote no mesmo repositório GitHub, depois faça novo deploy. Não misture arquivos da v5 com a v6. Mantenha o mesmo endereço e origem para que o navegador tenha acesso ao save local existente. Salas em andamento serão encerradas durante a atualização. Faça backup dos arquivos antigos antes de substituir. O serviço ainda é uma alfa cooperativa, não uma economia online segura.

## Executar no Windows

1. Instale Python 3.12 ou mais recente (https://www.python.org/downloads/). Marque a opção de adicionar Python ao PATH, se disponível.
2. Extraia o ZIP em uma pasta. Execute `iniciar_windows.bat` ou abra PowerShell dentro da pasta e execute:

```powershell
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe server.py
```

3. Abra http://localhost:8080 no Chrome/Edge. Escolha uma classe, nome e um código de sala (4 a 12 letras/números). Para jogar em duas abas, use o mesmo código; preferencialmente use perfis diferentes do navegador, pois o armazenamento local é compartilhado entre abas do mesmo perfil.
4. Se quiser jogar sozinho, use `Jogar solo`. Também é possível abrir `public/index.html` diretamente para o modo solo.

Linux/macOS: `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install -r requirements.txt`, `python server.py`.

## Hospedagem pública — Render

1. Crie uma conta no GitHub e um repositório. Envie o CONTEÚDO da pasta extraída (server.py, world.json, requirements.txt, public/index.html etc.), não apenas o ZIP. Não envie `.venv` ou `__pycache__`.
2. Acesse https://dashboard.render.com e crie um **Web Service** vinculado ao repositório.
3. Runtime Python; Build Command `pip install -r requirements.txt`; Start Command `python server.py`; Health Check Path `/health`. O servidor usa `0.0.0.0` e a variável `PORT` da hospedagem. Há também `render.yaml` para implantação por Blueprint e Dockerfile para hospedagem por contêiner.
4. Após o deploy, abra a URL HTTPS fornecida. Envie o mesmo endereço e código da sala aos seus amigos. O botão Copiar convite inclui o código no endereço.
5. O serviço precisa suportar WebSocket persistente. Hospedagem somente estática (GitHub Pages, por exemplo) oferece o modo solo, mas não o servidor multiplayer. Serviços gratuitos podem suspender instâncias ociosas e interromper sessões. Verifique limites e valores antes de contratar. O jogo não precisa de domínio próprio para começar.

Documentação: https://render.com/docs/web-services , https://render.com/docs/websocket , https://render.com/docs/free .

## Regras e limitações desta versão

- Servidor controla monstros, HP compartilhado, ataques inimigos, cálculo dos golpes, cooldowns de combate, pets e salas. Os personagens e efeitos são renderizados no navegador. O cliente ainda informa sua posição, classe, nível e atributos; há limites básicos, não proteção completa contra trapaças.
- Recompensas de abate são individuais para jogadores que contribuíram ou estão próximos. O saque, inventário, materiais, missões e progresso continuam locais. Não há banco de dados, autenticação, salvamento em nuvem, sincronização de itens entre computadores ou economia segura. Recursos de coleta e baús também são locais. Não compartilhe uma mesma conta de navegador se quiser progressão separada.
- Ao perder a conexão, o jogo pausa e mantém o save local; recarregue a página e reentre. Salas vazias expiram; zonas sem jogadores são reiniciadas após 30 segundos. O mundo compartilhado não é persistente. Para repetir uma dungeon, todos devem sair dela e aguardar o reset.
- O host pode receber conexões pela rede local se a porta 8080 estiver liberada no firewall; para internet, use um serviço com HTTPS em vez de abrir portas domésticas indiscriminadamente.
- Balanceamento inicial: guerreiro (100% ataque, 112% vida, 0,46 s ataque), mago (98%, 86%, 0,60 s), arqueiro (94%, 92%, 0,52 s), assassino (90%, 94%, 0,39 s). As habilidades e alcance são diferentes. Chefes de dungeon ganham +45% de vida por jogador adicional presente quando aparecem. Não há friendly fire. Valores iniciais, sujeitos a playtests.
- Testes desta versão: simulação de dano dos nove chefes sob ataques com stun; linha de ataque e invulnerabilidade; duas conexões WebSocket na mesma sala recebendo dano de Fenrir; cliente Canvas em Chromium, modo solo, venda em lote, proteção e transferência de itens. Testes reproduzíveis do servidor: `python tests/test_combat.py` e `python tests/test_websocket.py`. Não foi possível habilitar WebGL no ambiente de teste, nem validar um deploy público ou uma campanha completa de nível 1 a 30. O equilíbrio é inicial.

## Para um lançamento público

Implantar autenticação, salvar personagens/economia em banco (PostgreSQL), validar inventário, HP, movimentos e progressão no servidor, implementar reconexão com sessão autenticada, rate limits por IP, logs, monitoramento e backups. Fazer testes de latência, carga e balanceamento de todas as classes e dungeons. Se houver múltiplas instâncias, adicionar estado compartilhado/roteamento de salas (ex.: Redis). Até lá, use para testes cooperativos com pessoas de confiança.
