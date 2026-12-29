# Instruções para o Claude neste repositório

- Fale em português com o Lucas. Ele não é programador: explique em termos simples
  e diga o que ele precisa fazer, se houver algo. Ele prefere que você discorde com franqueza.
- Rasante é um jogo de nave de rolagem vertical (estilo Twin Cobra), cooperativo até 4 pessoas.
  ARTE (dez/2026, escolha do Lucas): "estilo 4" = desenho LISO em alta + leve filtro de pixel (o canvas tem
  W*Q pixels, Q=2.5, e é ampliado com image-rendering: pixelated). Câmera INCLINADA 35° vendo à frente.
  Jato preto com faixa laranja, painéis azul-marinho com detalhe laranja. Arte toda original, feita por código.
- Motor da câmera (`public/js/camera.js`): a lógica do jogo continua num plano 192 x H (nada de regra mudou);
  `proj(x, y, z)` leva pro ecrã (z=0 chão, z=CAM.ALT altura dos aviões); `linhaDoChao(sy)` faz o chão em perspectiva
  (cada faixa de 2 px da tela pega uma linha do pedaço de chão). No jogo.js, `noPlano(x, y, z, fn)` desenha qualquer
  coisa com a perspectiva. Ângulo, campo de visão e altura: `CAM.ang`, `CAM.fov`, `CAM.ALT` (mudar é só trocar o número).
- Terreno: `A.gerarPedacoHD` (liso, mais largo que a tela: margem MARG=80 dos dois lados). Objetos altos em 3D de
  verdade: `A.prop3D` / `A.sombraProp3D` (palmeira, pinheiro, pilar, farol, prédio com faces e janelas, vulcão, rocha, iceberg).
- Sprites antigos (inimigos, itens, chefões, explosões, aviões) passam por `A.suavizar` (Scale2x duas vezes = 4x) e
  guardam o tamanho lógico em `img.lw/lh`; use `A.LW/A.LH` e sempre desenhe com tamanho explícito. As naves do jogador
  estão virando MODELOS 3D (.glb) feitos por mim no Blender (pip `bpy`; scripts em ~/naves3d fora do repo, ex.: nave_b_v3.py:
  peças facetadas por convex hull + chanfro). `public/js/nave3d.js` renderiza com three.js (bundle mínimo em
  `js/vendor/three-gltf.min.js`) num quadradinho WebGL e carimba no jogo, com inclinação/giro/looping de verdade.
  Material cujo nome começa com "Pintura" = cor do jogador (troca na personalização); materiais com brilho piscam.
  Modelo 'naveb' (`public/modelos/nave_b.glb`, a "Nave B" da tabela do Lucas) é o padrão do boneco pessoa por enquanto.
- Inimigos comuns = MODELOS 3D "fotografados" em 16 ângulos (folhas em `public/img/inim/*.png`, quadro 0 = nariz pra baixo;
  `FOLHAS`/`desenharFolha` no jogo.js). Scripts em ~/naves3d (inim_*.py, torre_aa.py, gen/folhas.py). Canhão antiaéreo = tanque ou
  base de sacos de areia + torre que gira e mira. Chefões = 3D ao vivo (`public/modelos/chefes/*.glb`, `chefe3D` no jogo.js,
  `CF.usar3D` no chefes.js); gomos da Serpente vêm de folha. Peças: Torre0..3 (Fortaleza, mira via `rot`), Escudo/Tampa/Nucleo e Giro (Nave-Mãe).
- Naves 3D do jogador mostram peça (tanques/canhões/antena/aletas), emblema e pintura do hangar (nave3d.js: âncoras achadas na malha,
  pintura por shader em cima dos materiais "Pintura").
- Primeira vez: treino guiado antes da etapa 1 (solo; em grupo só os cartões), `rs_treino`; explicação do hangar na 1ª morte/vitória
  (`rs_dicaHangar`). Menu: "Rever o treino" e troca de lado dos botões esquiva/bomba (`rs_lados`).
- Etapa 1 sem clima extremo = modo fácil (`J.facil`): menos inimigos e tiros, chefão mais fraco. Depois que o chefão cai ninguém morre.
- Nuvens (`public/js/nuvens.js`): centenas de bolinhas com luz de um lado só (o Lucas preferiu círculos a ruído),
  ~22% de variação, algumas emendadas, torres de cumulonimbus em fatias de altura, nuvens baixas que a nave atravessa
  (véu branco), sombra grande e borrada no chão. Cada nuvem é desenhada uma vez (cache) e só carimbada.
- Tiros: os do jogador descem até alvos no chão; os dos canhões do chão sobem até a altura dos aviões (só visual).
- Porta-aviões: a cena 320x200 é alisada a cada quadro (`A.alisarCena`) num canvas 1280x800.
- Usa o MESMO projeto Firebase do Forma Palavras (`caca-palavras-6cd16`), num caminho próprio
  (`rasante/rooms/...`), e o mesmo perfil/boneco. Não quebre os outros jogos.
- Nunca mexa no Aura Battle (`duels-game`) nem no Firebase dele.
- `main` é o que está no ar: todo push em `main` publica o site no GitHub Pages (pasta `public/`).

## Como funciona

- `public/js/arte.js`: sprites (texto → pixels), terreno gerado por ruído (3 paisagens: Arquipélago,
  Cânion, Fiorde), nuvens, explosões e itens.
- `public/js/jogo.js`: tudo do jogo. O roteiro de inimigos sai da semente e a posição de cada inimigo é
  uma conta em cima do relógio da etapa (`pos(e, tau)`), então todo celular vê o mesmo sem trocar mensagem.
  Cada um manda a posição do avião (`estado/{uid}`) e o dano acumulado em cada inimigo (`dano/{uid}/{id}`);
  a vida do inimigo = vida inicial − soma de todos. Itens: quem pega grava `pegos/{item}`.
  Só o meu avião leva tiro na minha tela. O anfitrião avança a etapa (`meta.etapa`, `meta.inicio`).
- `public/js/musica.js`: trilha sintetizada (Web Audio), rock anos 80, 140 BPM, Mi menor, no molde do "take 2" do Suno.
  Música por paisagem: `public/musica/{arquipelago,canion,fiorde,cidade,vulcao}.mp3` (se faltar, cai em `public/musica.mp3` e depois no sintetizador); menu/hangar: `public/musica/menu.mp3`. Chefões: `public/musica/chefe_{fortaleza,tufao,serpente,mae}.mp3` (toca do alerta até ele cair; sem arquivo, segue a da fase). Se existir `public/musica.mp3`, o jogo toca o MP3 no lugar do sintetizador. Menu, sala, hangar e porta-aviões tocam `public/musica-menu.mp3` se existir; senão tocam direto do servidor da Suno (streaming de cdn1.suno.ai, versão 52b29050; se falhar, fica em silêncio); nunca gastar créditos de download da Suno (Lucas baixa pelo sunodownloader.io). Botões: Música (menu e ♪ no jogo) e Efeitos.
- Hangar ("Meu avião"): modelo + cor, salvo no aparelho (`rs_aviao`) e mandado em `players/{uid}/aviao`.
  Padrão "auto": a nave combina com o boneco (alien = disco, robô = drone, Drácula = morcego, passarinho = delta,
  bichinhos = hélice, astronauta = foguete, pessoa = jato). O Lucas NÃO quer a cabeça do boneco na nave (ficava grande demais):
  as naves mostram só a cabine de vidro. (`cabecaDeSVG` continua no arte.js, sem uso.)
- `public/js/chefes.js`: chefões em rodízio por etapa: Fortaleza (desenhada no jogo.js) → Tufão (helicóptero com laser
  e helicópteros ajudantes) → Serpente de Aço (só a cabeça leva dano cheio, gomos 30%) → Nave-Mãe (escudo; núcleo abre
  a cada 7 s, kamikazes ajudantes). Tudo em função de tau; tiros a cada 0,25 s (`disparo`), acerto/colisão próprios. Abaixo de 50% da vida o chefão fica "com raiva" (atira mais e mais rápido); a Fortaleza atira também pelas 4 torres.
- `public/js/clima.js`: clima extremo opcional (menu "Clima extremo" no solo; na sala o anfitrião liga, vai em `meta.clima`).
  Tempestade (raios, escuro, vento), Neblina (só enxerga perto do avião), Areia (ventania, visão laranja), Nevasca
  (avião escorrega no teclado). Clima por paisagem, 30% de chance de neblina. Vento empurra o avião e os tiros inimigos.
- Power-ups extras: S escudo (1 golpe), A alas (2 ajudantes por 20 s), F fúria (tiro ~2x por 8 s). Esquiva ↻ (Shift/C):
  giro de 0,45 s intocável com empurrão pro lado, recarga 2,2 s. Estado manda `es/al/fu/g` pros outros verem.
- `public/js/perseguicao.js`: estágio de perseguição em cada chefão (uma vez por chefão). `GATILHO` s depois que ele
  chega, a câmera desce pra trás dos aviões numa cena three.js inteira (cenário 3D por paisagem + naves + chefão),
  os tiros inimigos param, inimigos de chão ficam parados, ajudantes seguem voando e trombando (sem atirar). Você só
  mexe pros lados e sobe/desce (`p.h`, -1..1; a linha `p.y` fica parada). O chefão lança ataques com aviso (conta em
  cima do relógio + semente). Acaba quando ele perde `PERDA` (30%) da vida máxima; no grupo o comandante grava
  `meta.camChefe = {r, e, fim}`. Sem WebGL a luta segue normal. Números ajustáveis no `CFG` do arquivo.
  Teste local: `?gatilho=3` encurta a espera; `?fps=1` mostra o contador de quadros; `__rs.cam` mostra o estado.
  Só liga nas paisagens de `TEMAS_PERSEGUICAO` (jogo.js; Cidade, Cânion e Fiorde, aprovados pelo Lucas). CIDADE (`public/js/cidade3d.js`, aprovada pelo Lucas
  com a referência dele): ruas tortas com esquinas de 50-100°, larguras variadas, ruas laterais com prédio no fundo, prédios
  girados por trecho, prédios de PAREDE ESCURA (pedido do Lucas: nenhuma fachada iluminada nem letreiro neon brilhando; janelas e vitrines acesas PODEM), paleta PAREDES escura, tipos: comum, escritório todo de vidro (`texVidro`/`matVidro`), com varandas, escalonado; toldos/escadas de incêndio/caixas d'água, carros/ônibus/caminhão destruídos, horizonte de
  prédios (SEM névoa: as esquinas tampam a vista e só monta ~380 à frente). O corredor do jogo vira mundo via `MAPA.ponto`.
  Tiros dos aviões vão RETOS no mundo (só o míssil faz curva) e explodem nos prédios (vidro e papel; som 'vidro' e 'alarme').
  Efeitos ficam presos no mundo (`addFx`). Serpente de aço ondula como dragão chinês e voa de ré. Câmera com atraso e balanço,
  nunca entra nos prédios. Troca de câmera escondida pela "fenda" com o piloto do hangar no cockpit e um balão (`desenharFenda`); em grupo aparecem TODOS os pilotos (até 4) e cada um fala uma linha (`FALA` por chefão, `{p}` = nome de quem falou antes, `POR_FALA` s a mais por piloto); depois da troca a fenda sobe pro alto sem escurecer e o papo termina com o jogo rolando.
  Aviso do tiro só nos últimos `AVISO_PERTO` s. Tiros do jogador na perseguição mantêm o desenho da arma (mesmo nº de balas/feixes, mesmo espaçamento proporcional e mesma abertura do leque; laser = feixe contínuo). Serpente na cidade: tiro 15% menor (`tiroK`). Lucas não quer névoa/esmaecido na distância. Recorte de teste: `?recorte=cidade`. CÂNION (`public/js/canion3d.js`, ref. do Lucas): rio turquesa facetado correndo, paredes de rocha em blocos facetados com prateleiras de areia e arbustos, camadas horizontais (`estratos`, faixas de 5,5), arcos de pedra = obstáculos a cada ~5 trechos (`MAPA.obst`: alto = passa por baixo, ponte baixa = passa por cima; placa SOBE/DESCE em `avisoArco` 1,7 s antes; a câmera já vai pra baixo ou pro alto quando a placa aparece e fica lá até o arco passar (`camOb`), com `tetoCam` de segurança), céu dourado com mesas; `MAPA.cam` ajusta câmera/velocidade; tiro na parede = lascas e poeira (`quebrarRocha`). `?recorte=canion` (Nave-Mãe). FIORDE = o mesmo canion3d.js com `estilo='fiorde'` (PALETAS, `FIO`): gelo azul em faixas com neve e veios de rocha, pinheiros, pingentes, cachoeiras congeladas, placas de gelo boiando, água verde-petróleo com caustics (`texCaustica` no emissiveMap), céu com montanhas nevadas; arcos de GELO TRANSPARENTE (`matGelo`: Lambert com Fresnel/arco-íris/brilho correndo via onBeforeCompile). Tiro na parede = cacos de gelo e neve. Paredes em andares contínuos (`colunaGelo`, altura por lado do trecho `sL`), faixas e veios de terra, colunas de rocha; arco = fita lapidada de 6 lados com lascas (`arcoGelo`). Chefão (menos Serpente) voa solto: ondas somadas em x/y/z (`chefeAqui`, `AMP_CHEFE`) e inclina pela velocidade (`inclChefe`). Aprovado e no jogo; `?recorte=fiorde` (Tufão) pra testar.
- `public/js/luzes.js`: luzes que NADA escurece (pedido do Lucas: a Carol não enxergava a nave no escuro): pisca-piscas (vermelha à esquerda,
  verde à direita, branca estalando, turbina) e brilho dos tiros, somados DEPOIS de noite/nuvens/clima (`luzesPorCima` no jogo.js,
  `PS.desenharLuzes` na perseguição). Naves têm um mínimo de brilho próprio (`piso` em `ajustarClone`). Em grupo, na perseguição: seta amarela
  em cima da sua nave, nome em cima dos amigos, e os amigos voam um pouco à frente (antes ficavam uma nave dentro da outra).
- Perseguição: cidade a 106 de velocidade (era 125, "rápido demais"). Chefão sobe e passa POR CIMA dos arcos (`porCima`; gomos via `gomoAqui`).
  Qualidade automática: se o celular não acompanha, a resolução 3D cai pra 80% e depois 60% (`medirQuadro`).
- ARTE NOVA da perseguição (dez/2026, pelas 3 referências do Lucas): `art3d.js` (motor comum: blocos lapidados `pedra` com quina iluminada, sombra de
  verdade do sol, textura de pincelada `texTinta`, shader por tipo de superfície, contorno de tinta `contornar`), `mundo3d.js` (Cânion e Fiorde; usa o MESMO
  trajeto/arcos do canion3d.js, então a jogabilidade não muda; montagem aos pedaços por quadro, acelera se atrasar) e `cidade3d.js` com `novo=true`
  (fachada com janelas desenhadas no shader, neon em tubo, rua molhada, postes âmbar). APROVADA e no ar pra todos desde 22/12/2026; `?arte=1` mostra a antiga.
  Cores desses shaders são escritas direto como aparecem na tela. Na arte nova a tela fica mais nítida (`nitidezDaTela`, até 3,6 pixels por unidade).
  O pacote do three sai de `fonte/three-entry.js` (esbuild, three 0.187). Teste local: `__rs.PS.travarQualidade(1)`.
- `public/estudo/` (fonte em `estudo-fonte/estudo.js`, empacotar com esbuild + three): ESTUDO DE ARTE fora do jogo, pra o Lucas escolher
  o rumo visual: o mesmo cânion em "Realista" e "Refinado" (regra única de luz, paleta fechada, HUD com a fonte Chakra Petch).
- Testes: `__rs.pular(n)` vai pra etapa n, `__rs.dar('escudo')` dá item, `__rs.matarChefe()` derruba o chefão (só teste local).
- Campanha: veja "Campanha em duas voltas" no fim deste arquivo (5 etapas, 2 voltas). Entre as etapas o jogador vai pro porta-aviões
  (`porta.js` desenha a cena 320x200; a loja fica no jogo.js, seção "porta-aviões"). Em grupo: o anfitrião grava
  `meta.porta = etapa`; cada um marca `players/{uid}/pronto = etapa`; o anfitrião decola (`meta.etapa+1`, `porta: 0`).
- `public/js/loja.js`: créditos (1 a cada 10 pontos, guardados ao fim de cada etapa e no fim do jogo) e desbloqueios
  permanentes: ataque (calibre +12%, gatilho +8%, laterais, onda de choque [id `traseiro`], mísseis de apoio, arsenal = morrer não tira nível da arma), defesa (paiol, blindagem,
  tanque reserva, ímã, mecânico), manobras equipáveis (giro, turbo, looping, salto quântico, escudo-reflexo) e visual
  (pintura, rastro, emblema, peça). Salvo em localStorage `rs_hangar` e no perfil (`cacapalavras/profiles/{uid}/rasante`).
- `public/js/pilotos.js`: piloto em pixel art pra cada tipo de boneco, com as cores do boneco. O Lucas pediu: bichos
  continuam QUADRÚPEDES (gato, Carmelinha, Maltesinha) só com gorro, óculos, cachecol e coletinho; passarinho de lado;
  Drácula de frente com as asas fechadas como capa. Nada de bicho "humanizado".
- Pilotos com arte do PixelLab (conta do Lucas, plano de teste: 1 geração por vez, ~5-20 por dia): `public/img/pilotos/<tipo>.png`
  (64x64, um por tipo de boneco). `pilotos.js` repinta pele (só na altura do rosto), cor do alien, metal do robô, pelagem do gato e
  penas do passarinho com as cores do boneco. Se a imagem não carregar, cai no piloto desenhado por código.
- Paisagens: 5 (Arquipélago, Cânion, Fiorde, Cidade à noite, Vulcão). A etapa 1 é sempre o Arquipélago; as 3 seguintes saem
  sorteadas pela semente (`A.temaDaEtapa`). Cidade: quarteirões de 26 px, prédios em camadas com janelas acesas, holofotes.
  Vulcão: a "água" é lava (borbulha), cones de vulcão soltando fumaça, brasas subindo; clima próprio "chuva de cinzas".
- Sombra das naves: o Lucas quer BEM pequena e discreta (a nave voa alto). Sombra grande parece maquete com a nave rente ao chão.
- Profundidade: objetos altos em camadas (palmeira, farol, pilar, pinheiro, iceberg) com perspectiva a partir do centro
  da tela, nuvens altas passando por cima, avião inclina nas curvas, fumaça subindo das crateras.
- Climas vistos de cima: chuva/neve caem rumo ao chão e respingam; raios com círculo de aviso no chão (acertam quem
  estiver dentro); areia e neblina fecham a visão em volta do avião; nevasca escorrega até no toque.
- `public/js/rede.js`: Firebase (ou banco de teste no navegador com `?local=1`).
- O boneco vem de `/forma-palavras/js/avatar.js` (mesmo endereço justletmein2.github.io).
- `database.rules.json` tem as regras do projeto INTEIRO. ATENÇÃO: a regra da Palhetada guarda
  uma senha que só existe no Console (no arquivo está `SENHA_SO_NO_CONSOLE`). Nunca peça pro Lucas colar
  o arquivo inteiro por cima: só o bloco que mudou.

## Testar

- Sirva uma pasta com `rasante/` (= public) e `forma-palavras/` lado a lado e abra
  `rasante/index.html?local=1` em duas abas (cada aba é um jogador).
- `?local=1&imortal=1` não morre; `&dur=15` faz o chefão chegar em 15 s.
- Fora do github.io (ex.: prévia como artefato do Claude) o jogo entra em modo "prévia": só sozinho.

## Detalhes do jogo

- Armas (item muda de cor sozinho): laranja = Leque, azul = Laser (atravessa), verde = Míssil teleguiado.
  Mesma cor = nível +1 (até 4). Morrer tira 1 nível. Itens B (bomba) e + (vida).
- Aviões vermelhos ("portadores") soltam os itens. Chefão a cada 96 s; vida dos inimigos cresce com
  o número de jogadores e com a etapa. Em grupo, quem perde todas as vidas volta na etapa seguinte com 2.

## Pilotos em 3D (dez/2026; no jogo dentro do cockpit)

- `fonte/bonecos/esculpir.py` (python3 com bpy + scikit-image) esculpe os bonecos e grava `public/modelos/pilotos/<nome>.json`
  (peças por grupo: cabeça, olhos, orelhas, rabo, asas, braços, cachecol; e por material, pra trocar cor).
  `public/js/boneco3d.js` monta, pinta (mesma luz/contorno do `art3d.js`) e anima. `criarBoneco(..., cores)` recebe `{ material: '#hex' }`.
- Prontos: os 8 tipos (Carmelinha com orelhas em pé e pontudas, "de elfa", pedido do Lucas), mais as versões SENTADAS `*_s` pro cockpit. `doLook(look)` em boneco3d.js dá arquivo, cores e modelo
  (alien e robô têm variações em grupos `m_*`). Amostra: `public/estudo/pilotos/`. O porta-aviões ainda usa os pilotos em pixel.

## Cânion HD e naves novas (dez/2026, no ar pra todos; `?arte=1` mostra os antigos)

- `public/js/garganta.js`: cânion no nível da referência. Rochas esculpidas por `fonte/cenario/canion.py` (→ `public/modelos/canion.json`, versão de perto e de longe)
  e carimbadas com InstancedMesh; sombra feita com a versão leve (malhas `sombra`, count 0 fora do mapa de sombra); rio com textura de pinceladas (`texRio`).
  Mesmo trajeto/arcos do canion3d.js. `MAPA.hd` liga: chefão mais alto (`CHEFE_ALT`; os tiros sobem na mesma proporção), câmera olhando pra onde o rio vai, nave 22% maior.
  O ar claro na distância existe de propósito (está na referência do Lucas), mesmo ele não gostando de névoa em geral. Se o JSON não carregar, cai no mundo3d.js.
- Naves e Nave-Mãe: `fonte/naves/forja.py` (ferramentas) + `modelos.py` (as 7 naves, `mae`, `kamikaze`). Saem como `*2.glb` com sombra de contato gravada na cor dos
  vértices e nós `Bocal` (onde sai a chama). `NOVOS` no jogo.js escolhe os arquivos.
- CUIDADO ao testar dano aqui: sem placa de vídeo o jogo roda a 1-2 quadros/s, o `dt` é limitado e os tiros "ficam pra trás"; pra medir acerto, pule o `ren.render`.

## Vista de cima em 3D (LIGADA PRA TODOS desde 22/12/2026; `?visao=1` mostra a antiga, `?visao=2` força a nova; botão "Gráficos" no pause e no menu, `rs_graficos`; o Lucas NÃO quer troca automática pro antigo; `&paisagem=arquipelago|canion|fiorde|cidade|vulcao` começa direto nela)

- `public/js/cima3d.js`: desenha a vista de cima inteira em three.js com a MESMA câmera (camera.js) e as MESMAS alturas/posições (arte.js, `gerarPedacoHD(..., soDados)`), então
  nenhuma regra muda. Relevo = patamares com parede lapidada tirados do contorno das alturas (`montarTrecho`), paletas em `PAIS`, enfeites que não mudam regra em `enfeitar`,
  água/lava com distância da margem, sombra do sol, objetos e inimigos carimbados (InstancedMesh), explosões de bolas lapidadas, nuvens que clareiam perto da sua nave.
- `desenharCima` (jogo.js) monta a lista do quadro e desenha por cima, em 2D, tiros, itens, escudo, faíscas (`public/js/tiros2d.js`). Peças dos chefões vêm do próprio chefes.js (`CF.usar3D` coletando).
- Modelos: `fonte/naves/inimigos.py` (inimigos e chefões novos `*2.glb`) e `fonte/cenario/mapa.py` (palmeiras, rochas, prédios...), depois `fonte/cenario/empacotar.py` junta tudo em
  `public/modelos/cima.bin` (as pastas mapa/ e inim/ são só intermediárias, fora do git). Painel novo: `body.hd` no fim do style.css.
- Falta: vitrine do menu, porta-aviões e pilotos 3D (o Lucas quer os bonequinhos por último).
- ALTITUDE (pedido do Lucas): na vista nova `CAM.ALT` = 66 (na antiga, 34; `altitude()` no jogo.js); chão com menos cor/contraste (fim do FRAG do cima3d.js), nuvens entre a nave e o chão,
  luz de borda em quem voa (`uVoo`). SEM contorno escuro nas naves: o Lucas não gosta (tirado também da perseguição; só os bonecos ainda têm).
- Cidade vista de cima: `public/js/cidadecima.js` (shoppings, estádios, campos, quadras e bosques em `especial`; quase sem lagos, pra não parecer o Arquipélago; malha torta, quarteirões em polígono, lotes, pontes, parques, carros). Só arte: os tanques seguem nos lugares do jogo e o lote deles vira pracinha.
- Destroços: `J.quedas` (jogo.js, em `matar`) e `destroco` (cima3d.js); o chefão derrubado também despenca (`J.ultPartes`, `cai`). Só visual, só na vista nova.
- Vento (`CL.vento` devolve [x, y]): muda de rumo a cada ~9-14 s pela semente, igual em todos os celulares; vale no jogo todo. O desenho usa o deslocamento somado (`AR`) pra não dar salto.
- TIROS INIMIGOS: a cor diz como o tiro anda (`BALAS` e `andarBala` no jogo.js): rosa reto (caças), violeta freia e dispara (formação em V, Nave-Mãe), limão curva (bombardeiro, anéis, Serpente),
  vermelho corrige a mira no 1º segundo (canhões/tanques, Fortaleza), azul-escuro ondula (helicópteros, Tufão). Cores escolhidas pra não parecer com cenário nem com luz de poste.
- NUNCA escrever no jogo o ponto fraco dos chefões (nem no alerta, nem nas falas dos pilotos): o Lucas quer que a pessoa descubra sozinha ou pela letra da música.
- `TEMPORADA` (loja.js): some 1 pra todo mundo recomeçar créditos, ataque, defesa e manobras do Rasante; o visual comprado fica. Cada aparelho aplica ao abrir (cópia em `rs_hangar_antes`).

## Cenas do cockpit (dez/2026, pedido do Lucas: câmera tipo Top Gun Maverick)

- `public/js/cabine.js` (renderizador próprio): ENTRADA = fala -> gira, manobra e mergulha com a câmera presa no piloto -> perseguição. SAÍDA = passagem apertada vista de fora -> "Uau! Foi por pouco!" + fala
  -> GoPro na asa subindo até as nuvens -> jogo normal. Tudo é conta do tempo (`trecho`, `pose`, `fala`); durações em `duracao(n)` (n = pilotos), usadas também pela perseguição (`PS.setTempos`). Em grupo a tela divide.
- Fundo = um shader só (`FUNDO_F`): céu, nuvens, mapa da fase borrado e paredes, a partir da altitude e da inclinação. Penduricalhos, bonequinho do painel e cabeça = física de verdade (`fisica`).
- TODOS os pilotos vão SENTADOS na almofada (cor escolhida no hangar, `a_*`; padrão vermelha; `*_s.json`; bichos de cinto, pessoa/alien/robô com a sola da bota pra câmera; foto de referência do Lucas); uma mão no manche (`segurar`); o gato dá patadas no penduricalho quando ele balança (`patada`).
- `cenaAgora(t)`/`desenharCena` no jogo.js: durante a cena ninguém atira nem se machuca; botão Pular só sozinho. Se o chefão cai no meio da perseguição a saída é curta (`K.curta`). Sem 3D cai na fenda antiga.
- Hangar, aba Cockpit: almofada, estofado, painel, luzes, penduricalhos (`k_*`, 2 lados) e mimo do painel (`b_*`). Modelos: `cabine()` e `mimos()` no esculpir.py. Coordenadas dos modelos têm que caber em +-5,4 (int16).
- Esquiva na perseguição usa a manobra do hangar (salto vira subir/descer; escudo-reflexo devolve o ataque no chefão).
- Ver as cenas soltas: `estudo/cabine.html?p=gato&tema=1&nave=jatoa` (tema 0-4; vários pilotos separados por vírgula).
- SONS das cenas: `public/js/sons.js` (hora marcada em `DEIXAS`, volume geral em `VOLUME`; motor em laço `ronco`, que muda com o voo e se apaga sozinho) e `sonsDaCena` no jogo.js. Arquivos em `public/sons/`
  (todos CC0, fontes no `CREDITOS.txt`), misturados por `fonte/sons/montar.py`. Se não carregarem, tocam os sons sintetizados antigos. Respeitam o botão Efeitos.

## Campanha em duas voltas e fase do espaço (22/12/2026, pedido do Lucas)

- `public/js/campanha.js`: 5 etapas no tempo normal -> a Nave-Mãe de verdade FOGE -> história -> as mesmas 5 com clima extremo -> ela é destruída -> fim. Não existe mais botão de clima no menu/sala.
  Cada chefão dá um item (`PASSES`: `n1..n5`, `x1..x4`), gasto no hangar do menu (aba Itens) pra começar na fase seguinte; o último dá a Bússola do Universo (`livre`, infinita: chefão, paisagem e clima à escolha).
  Itens em `HG.itens`. `COMECO` (jogo.js) = escolha atual; em sala vale a de quem criou. Online: `meta.{etapa, clima, tema}`.
- Vitória: `vencerChefe`/`atualizarVitoria`. A música do chefão pula pro final (`FINAL` em campanha.js: [segundo do pulo, duração]) e a volta pro hangar cai no último acorde. Trocou a música? Atualize `FINAL`.
  Arquivos: `musica/chefe_{fortaleza,tufao,serpente,mae,final}.mp3` e `musica/galaxia.mp3` (fase 5). Escolhas do Lucas: Fortaleza 35290c01, Tufão 82474571, Serpente 1b97033a, Nave-Mãe 70221d5e.
- Etapa 5 (tema 5, 138 s até o chefão): `roteiroEspaco` (jogo.js), `espaco3d.js` (céu, Júpiter, anéis, túnel, galáxia; trechos em `TRECHO`), desenhada SEMPRE pelo cima3d.js. Asteroides e gelo = inimigos `aste`/`gelo` (mov `deriva`). Clima próprio: `solar`.
- Chefão final: `final.js` (fases, canhões de raio, barra de vida em pedaços, posição) + `J.fin` + `passoCorrida` (jogo.js). Canhões = `J.armas` (voltam a cada fase; com eles de pé o casco leva 35%). 3 corridas em `trincheira3d.js`
  (pilares em retângulos u/v, torres, gerador, câmeras da ceninha; velocidades em `FASES`), rodando dentro do perseguicao.js (tipo `trincheira`). Online o comandante grava `meta.fin = {r, c, p, ini, d0}`.
- Modelos: `fonte/naves/final.py` (chefão `chefes/final2.glb` e `sonda`, depois rodar empacotar.py).
- Teste: `?local=1&imortal=1&etapa=5&clima=1`.
- Buraco negro do último chefão (referência do Lucas): regras em `final.js` (`BURACO`, `buraco`, `puxao`, `engole`, `cortaRaio`), `passoBuraco`/`poeiraDoBuraco` no jogo.js, visual em `espaco3d.js` (`buraco`) sobre o mapa
  `public/img/buraco.png` (luz curvada de verdade, assado por `fonte/efeitos/buraco.py`, ~1 min). Engole tiros dos dois lados e até o raio dos canhões; puxa só as naves dos jogadores (quem foge sempre escapa; parado morre). Tiro a menos de `ENGOLE` entra em espiral com rastro (conta em ângulo+raio, vale em qualquer FPS) e some ao tocar no preto (`PRETO`).
- Música da fase 5: Toccata take 1 (c2f4ccb9) = `galaxia.mp3`; último chefão: remix B (68ab6e92) = `chefe_final.mp3`, pulo do final em 173,42 s.
- Músicas dos chefões (`chefe_*`) são baixadas INTEIRAS no começo da etapa (blob, `faixaDe`), senão o pulo pro final depende do servidor/internet. Teste de música: servidor simples do Python não aceita pular no meio do arquivo.
- Velocidade dos tiros inimigos (`dispararInimigo`): 1,18 na volta normal (22/12, Lucas achou fácil; era 1), 1,25 no clima extremo (era 1,12; tem que ficar acima da normal). O último chefão tem velocidade própria.
- Cenas do cockpit: a música fica abafada e baixa (`abafarMusica`, números em `ABAFA`, jogo.js) e volta ao normal no fim; câmera mais aberta SÓ dentro do cockpit (`ABRE` no cabine.js; o Lucas não quer que mexa na GoPro da asa nem nas tomadas de fora). Celular quase não toca grave: som de efeito precisa ter médio/agudo.
- SONS ESCOLHIDOS pelo Lucas (22/12, ouvidos em `public/estudo/sons.html`): virada, nuvem, puxada, vão, raspão e arrancada = A (jato de verdade); mergulho e escapada = C (cinema). Ligados em `sons.js` (`DEIXAS`), arquivos em `public/sons/op`
  (feitos por `fonte/sons/opcoes.py`). Motor de fundo muda com a nave (`MOTOR`): A no jato, Nave B e morcego (pedido dele); B no disco; D no monomotor; drone = B mais agudo e foguete = C (escolha minha, ele deixou "etc").
- VENTO na perseguição (pedido do Lucas 22/12): `rajadas` no perseguicao.js avisa `cb.vento` em cada curva (cidade, cânion e fiorde; mais forte colado na parede) e em cada arco; toca `op/esquina_1..3` (`ventoDaParede`, jogo.js), vindo do lado de dentro da curva.
- AVISO da esquiva: `op/pronta` toca quando a manobra recarrega (não toca nas cenas). Na entrada, quem joga sozinho fala uma 2ª frase (`LEMBRETE`, +1,5 s = `SOLO2` no cabine.js); em grupo o lembrete é a fala do 2º piloto.
- DESEMPENHO da vista de cima (22/12/2026, o celular do Lucas engasgava): sombra só refeita quando a lista de objetos muda (`refaz`/`chaoAnt`), objetos fora do alto da tela cortados, modelos enxugados no `empacotar.py` (`ALVO`),
  pedaço novo do mapa montado aos poucos (`montarTrecho` é gerador; `A.adiantar` calcula as alturas antes), qualidade desce sozinha até 0,48 (nunca troca pro antigo). Medir com triângulos e JS por quadro, não com FPS daqui.

## Hangar novo (23/12/2026, pedido do Lucas: mais bonito e com os bonequinhos 3D)

- Cena: `public/js/hangar3d.js` (mesmo renderizador do cockpit, via `CB.base()`): nave flutuando na plataforma, piloto 3D do lado (tocar = acena), porta aberta pro pôr do sol; em grupo, os amigos com as naves deles ao fundo.
  Câmera por aba em `VISTAS`; `manobra` mostra a manobra na nave; `rastro` desenha o rastro. Sem 3D, cai na cena antiga em pixel (`porta.js`).
- Interface no jogo.js ("porta-aviões"): abas com ícone, subabas (`SUBS`), vitrine em quadradinhos (`cartao`), ficha embaixo (`desenharFicha`). Tocar num item EXPERIMENTA na nave/cockpit antes de comprar (`PORTA.sel`, `kitVendo`); se já é dele, equipa na hora.
- Desenhos das abas, melhorias, manobras e amostras: `public/js/icones.js`. Emblemas agora são desenhados em alta (`desenharEmblema`, nave3d.js) e a pintura Chamas foi refeita.

## Tela inicial, sala, fim de jogo e interface (23/12/2026, pedido do Lucas)

- `public/js/conves3d.js`: convés do porta-aviões no pôr do sol (renderizador do cockpit via `CB.base()`), desenhado no canvas `#conves` atrás das telas `.conv` (início, opções, como jogar, sala, fim). Na sala os amigos estacionam as naves
  (`VAGAS`); ao jogar, todos decolam (`lancar()`, 1,55 s por cima do começo da contagem, não atrasa a partida). O enquadramento segue a área sem interface (`livreMenu` no jogo.js). Sem 3D, fica só o degradê do céu.
- Interface toda no mesmo estilo do hangar: variáveis de cor no `:root` do style.css, fonte Chakra, botões `.btn` com pontas em diagonal, `.folha` = bloco de botões embaixo (vira coluna à esquerda em tela larga/deitada).
- Opções (música, efeitos, gráficos, lado dos botões): qualquer botão com `data-op` (menu e pause), textos em `OPCOES`. O contador de bombas fica só no botão B.
- CUIDADO (23/12/2026): `chaoY`/`chaoDe` com posição fora da tela REFAZ um pedaço do mapa que já saiu da memória (~12 ms cada, todo quadro). Era isso que derrubava os quadros perto do chefão e na vitória: as crateras velhas ficavam
  na lista. Agora `chaoY` devolve 0 fora da tela e as crateras que passaram são apagadas. Teste da fase inteira: medir JS por quadro derrubando os canhões do chão.
- EMBALO nas esquinas da cidade (23/12/2026, pedido do Lucas: não parecer trilho): `EMBALO`/`TR.DR` no cidade3d.js (o caminho inteiro abre pra fora na esquina fechada; tiros, chefão e batidas junto, então a dificuldade não muda)
  e `DERRAPA` no perseguicao.js (câmera escapa pra fora, olha pra dentro e deita ~10°). As naves agora deitam pro lado de DENTRO da curva em todas as perseguições (antes deitavam pra fora, era erro de sinal).
- SAÍDA DA PERSEGUIÇÃO (23/12/2026, pedido do Lucas): fuga (o chefão não cabe no vão: Fortaleza/Tufão/Serpente passam por cima, a Nave-Mãe dá um salto quântico, e descem do outro lado) -> aperto -> alívio (fala) -> foguete (a nave dispara
  pra cima, vista de fora) -> subida (GoPro, com o chefão furando as nuvens atrás). Durações: `FUGA`, `APERTO`, `FALA2`, `FOGUETE`, `SUBIDA` no cabine.js. Total 14,65 s sozinho. O mundo dessas cenas é de verdade: `public/js/massa3d.js`
  (cidade, mesas de rocha ou gelo numa malha só) + chão no shader (`GLSL_CHAO`). Ver solto: `estudo/cabine.html?tema=3&chefe=tufao&p=gato&nave=naveb`. Teste dentro do jogo: relógio parado (`__trava`/`__passo`) em /tmp/jsai.py.

## Momentos de cinema, recife e vulcão (23/12/2026, pedidos do Lucas)

- `public/js/drama.js` (contas e desenhos) + seção "momentos de cinema" do jogo.js:
  - Raspão: tiro que passa a menos de `RASPAO.PERTO` dá zunido, luz e pontos (emendar vale mais). Na perseguição vale pros ataques do chefão (`cb.quase`).
  - Chefão se despedaça: `AVARIA` (pontos que pegam fogo por faixa de vida), `torto` (inclina), placas (`placas` no cima3d.js, `despedacar` no perseguicao.js).
  - Entrada do chefão: nome gigante (`desenharNome`), jeito de chegar de cada um (`chegada`), ninguém morre nos 2,5 s (`J.apresenta`).
  - Golpe final: `pintarGolpe` no cabine.js (cena 'golpe', `GOLPE`/`ESTOURO`), só visual, em cada aparelho; o último chefão tem o fim dele próprio.
  - Manobra em dupla (só em grupo): quem esquiva acende um anel por `DUPLA.CONVITE` ms; se outro esquivar nesse tempo, `comecarDupla`. Rede: `estado/{uid}` manda `du` (contador) e `dc` (parceiro). Só quem completou conta o dano.
- `public/js/vale3d.js`: base comum dos cenários novos da perseguição (trajeto/arcos do canion3d.js, carimbos, montagem aos pedaços). Usada por:
  - `recife3d.js` (tema 0): DEBAIXO D'ÁGUA, referência do Lucas = abismo azul sem chão, lajes escuras com topo de areia, corais só nas prateleiras, jatos azuis. ESCALA: a nave tem ~12 m (1 unidade = ~1,7 m),
    então peixe e coral são MIÚDOS (o Lucas reclamou de peixe gigante); quem dá o tamanho é a baleia. NADA de fogo aqui (`mar()` no perseguicao.js troca tudo por bolhas/ondas; os tiros fervem a água e deixam rastro de bolhas).
  - `lava3d.js` (tema 4): garganta de basalto, rio e cascatas de lava, vulcões em erupção no céu.
- A 1ª perseguição do jogo (Arquipélago, volta normal) é a MAIS FÁCIL: `FACIL`/`LICOES` no perseguicao.js (poucos ataques, lentos; acaba com 15% da vida do chefão). Bater num arco só solta bolhas. SEM limite de tempo e SEM trilha/guia/piloto automático: o Lucas achou demais.
  As placas SOBE/DESCE aparecem nela também (pedido do Lucas, 23/12); só o letreiro "PERSEGUIÇÃO!" fica de fora.
- Opção "Mergulho no mar" (menu, `HG.mar`): desligada por qualquer um da partida, a perseguição debaixo d'água é pulada pra todos (`pulaMar`). `SEM_MERGULHO` = marcas (SHA-256) de contas que já vêm com ela desligada; gerar com
  `printf 'rasante:email' | sha256sum`. NUNCA escrever e-mail no código (repositório público).
- Cenas do cockpit no tema 0: a nave entra no mar em `TCHBUM` do mergulho e salta pra fora no foguete (`respingo`); fundo `mar()` no FUNDO_F; paredes por `cenaDeSaida` do recife3d.js.
- Sons novos sintetizados em `fonte/sons/novos.py`. Testes: `?recorte=recife` e `?recorte=vulcao`.

## Resgate do parceiro e medalhas (23/12/2026, pedidos do Lucas)

- `public/js/resgate.js`: em grupo e SÓ fora do clima extremo, quem é derrubado ejeta de paraquedas (4 s; 7,5 s se era a última vida). Parceiro encostou (`RAIO`) = ele volta na hora, com a vida de volta e a arma igual.
  O lugar é conta do relógio (`lugar`). Rede: `estado/{uid}` manda `pq` ([começo, x, y, duração]) e, em quem salvou, `rg` ([uid, começo]); quem caiu confere e volta (`resgatado`, jogo.js). Não vale na perseguição nem nas cenas;
  se a perseguição começa com alguém no ar, ele volta com pelo menos 1 vida. Boneco 3D e copa desenhados pelo cima3d.js (`paras`); nos gráficos antigos, `desenhar2D`.
- `public/js/medalhas.js`: 14 medalhas, progresso em `HG.med`, contado por `feito(id)` no jogo.js. O prêmio é visual e NÃO se compra: itens da loja.js com `med` (pinturas ouro/relâmpago/tigre/galáxia, rastros cometa/fita,
  emblemas asas/caveira, peças faróis/asinhas/coroa, luz aurora, painel tempestade, medalha de pendurar, troféu). Aba Medalhas no hangar: tocar experimenta o prêmio. Aviso na partida: `#medAviso`.
  Medalha nova = uma linha em `MEDALHAS` + o item com o visual + um `feito(...)`. Quem já tinha itens de chefão ganha as medalhas correspondentes (`normalizar`).
- Salto quântico (`m_salto`): saiu da loja, é prêmio de completar o jogo (medalha Herói da Terra, pedido do Lucas). Quem já tinha comprado continua com ele (`compradoVale`).
- Testes: `__rs.morrer()` e `__rs.feito('porumfio', 10)`.

## Diamantes de choque e cone de vapor (26/12/2026, pedidos do Lucas)

- `LZ.diamantes` (luzes.js): quem usa qualquer rastro personalizado ganha o jato com losangos de luz na cor do rastro (`DIAM`). Vale na vista de cima, na perseguição (menos no mar), nas cenas de fora do cockpit (`jatos`) e na aba Rastro do hangar.
  O rastro chega no desenho pela ficha da nave (`kit.vis.rastro`, posto no fim de `A.aviao`). Rastro novo = uma linha em `DIAM` também.
- Cone de vapor (`criarCone`/`porCone`, cabine.js): na tomada `foguete` (a nave dispara pra cima, no fim da saída da perseguição), dura ~0,85 s. Ver: `estudo/cabine.html?tema=1&chefe=tufao&kv={"rastro":"cometa"}`.
- SALAS atrás do vidro (`public/js/salas.js`, interior mapping): só no que está de LUZ ACESA (pedido do Lucas): vitrines da rua (`VITRINE_F`, malha `M.s`) e andares acesos dos prédios de vidro (`FACHADA_F`, uTipo 1).
  Técnica do Spider-Man de PS4 (sala já pronta numa figura; o shader só acha o ponto da caixa e lê uma vez). 16 salas desenhadas em `texSalas` (0-7 escritórios, 8-15 lojas), 13 ms uma vez só. Custo dentro do ruído da medição.

## Perseguição: mira, duração e câmera lenta (26/12/2026, pedidos do Lucas)

- Medido com a nave seguindo o chefão: na cidade quase nada acertava (tiro reto batia no prédio da esquina; míssil a 144 atrás de um chefão que foge a 106). Agora o tiro reto sai apontado pra onde a rua leva o chefão
  (`des`/`DESVIO` em `atirar`), o míssil segue a rua e acelera até 255 (`MISSIL`), e a caixa de acerto da cabeça da Serpente ficou do tamanho do desenho.
- Duração: `perda(tipo, tema)` no perseguicao.js diz quanto da vida o chefão perde até acabar (Serpente 17%, Nave-Mãe 10%, outros 30%; cidade x0,8). Alvo: menos de 1 minuto com arma fraca. Medidor: `PS.mira()`, `diagCam().chefeX/chefeH`.
- CÂMERA LENTA no raspão (`LENTO`, `pedirLento`, `somarLento`, `passoLento`, jogo.js): 0,5 s a 32% da velocidade, no máximo uma a cada 2 s (`PAUSA`). O relógio da etapa é de todos, então cada raspão atrasa o relógio de TODO mundo
  no mesmo tanto: `estado/{uid}.lm = [rodada, quantos]`, e `J.lento` entra na conta do `tempoEtapa`. Qualquer conta nova de tempo da etapa tem que usar `tempoEtapa()`, nunca `agoraMs() - J.inicio`.

## Chefão que evaporava (26/12/2026)

- O Lucas derrubou o chefão da etapa 1 antes da perseguição: 345 de vida contra 43/s do míssil nível 4, e a perseguição só vinha aos 10 s. Agora (`danoNoChefe`, `CEDO`, `PISO`, `RITMO`, jogo.js):
  a perseguição começa quando ele cai pra 70% da vida OU aos 10 s (em grupo o comandante grava `meta.camChefe.ini`); antes dela ele não passa de 50%; na etapa 1 o dano acima de um ritmo por segundo vale só uma parte.
  Vida da Fortaleza na etapa 1: ~499 (era 466; +7% a pedido do Lucas, 26/12). Perseguição do recife: 35% da vida (`FACIL.PERDA`), ~10 a 18 s de voo com qualquer arma. Luta inteira: ~36 s (arma no máximo com fúria) a ~60 s (arma inicial).
- SAÍDA DEBAIXO D'ÁGUA travava (26/12/2026): desenhava 3,6 milhões de triângulos por quadro. Agora `ver(cam)` (`cenaDeSaida`, recife3d.js) só manda o que a câmera vê, com coral leve de longe (~180 a 265 mil).
  As leituras da textura `uTinta` nas rochas são o que mais pesa no sombreado do recife (vale na perseguição também): não somar leituras à toa. As cenas do cockpit agora usam a mesma redução de nitidez da perseguição (`PS.qualidade()`).

## Mouse no PC (27/12/2026, pedido do Lucas)

- A nave segue o cursor sem segurar botão; esquerdo esquiva, direito bomba (`RATO`, `alvoDoRato`, jogo.js; `C.planoDeVoo` = contrário do `proj`). Vento/buraco negro/esquiva viram uma diferença nave-cursor que some só
  conforme o mouse anda: mouse parado não pode anular empurrão. Na perseguição a posição do cursor na caixa vira lado + altura (`p.h`). Toque e teclado seguem como antes.

## Armas novas e escolha das 3 (29/12/2026, escolhidas pelo Lucas; a "bomba-chiclete" ele NÃO quis)

- `public/js/armas.js`: números, jeito de andar e desenho de Raio em cadeia, Lança-chamas, Bumerangue, Ricochete e Elo. `NOMES` vai pela rede como número: arma nova entra SÓ no fim da lista.
  Acerto: `raioEmCadeia`, `passoElo`, `elos`, `moveBalas` (jogo.js); na perseguição `atirar`/`atualizar`/`tiroNovo` (perseguicao.js; lá o raio e a chama são tiros largos e o bumerangue acerta dobrado de uma vez).
- Hangar, aba Armas (`w_*` na loja.js, `HG.armas` = sempre 3, `LJ.levar`). `roda()` = o que passa na letra do item (cada pessoa vê as dela).
- ELO só existe com 2+ pessoas na partida (pedido do Lucas): sozinho ele dá lugar a uma clássica, e quem fica sozinho no meio da partida troca na hora (`emGrupo`). O feixe queima e corta tiros nos dois aparelhos; a onda pra frente é o que alcança chefão.
- Medido (robô, etapa 2, abates nv1/nv4): leque 85/137, laser 101/133, míssil 93/143, raio 106/139, chamas 125/143, ricochete 79/142. Chamas é a mais forte de perto.
