// Dados de EXEMPLO para a versão de demonstração (sem login, somente leitura).
// Vêm do conteúdo-base do seed.html; eventos, limpeza, grupos e avisos abaixo são fictícios.
const ORIXAS = [
  {
    nome: "Oxalá",
    saudacao: "Epá Babá Oxalá ou Exê Babá",
    cores: "Branco, cristalino, furta-cor",
    trono: "Trono da Fé (polo positivo)",
    dominios: "Seu campo de atuação preferencial é a religiosidade dos seres, aos quais ele envia o tempo todo suas vibrações estimuladoras da fé individual e suas irradiações geradoras de sentimentos de religiosidade, também atua no campo da paz, harmonia e serenidade.",
    desc: "Oxalá está assentado no polo positivo do Trono da Fé, a primeira das Sete Linhas de Umbanda. É o Sol da vida. O recebimento do batismo de Umbanda é a bênção de Oxalá, que consagra os filhos adeptos como forma de protegê-los contra o mal e contra a negatividade."
  },
  {
    nome: "Oyá-Tempo (Logunã)",
    saudacao: "Oiá Tempo",
    cores: "Azul escuro, branco, preto e prata",
    trono: "Trono da Fé (polo negativo/cósmico)",
    dominios: "Oyá é o próprio Tempo por onde caminham os seres que estão buscando o Criador; é o rigor divino para com os filhos que Lhe voltaram as costas, abdicando da fé no Criador. Sua atuação se dá principalmente naqueles que vivem sob a ilusão da ausência de religiosidade/espiritualidade.",
    desc: "Oyá-Tempo é a Orixá assentada no polo negativo do Trono da Fé e seu campo preferencial de atuação é o religioso, onde ela atua como ordenadora do caos religioso. O \"Tempo\" é a chave do mistério da Fé — é na eternidade do tempo e na infinitude de Deus que todas as evoluções acontecem. Oxalá é o Sol da vida enquanto Oyá é o Tempo, onde tudo se realiza."
  },
  {
    nome: "Oxum",
    saudacao: "Ora ie iê ô",
    cores: "Rosa, dourado, azul e amarelo",
    trono: "Trono do Amor (polo positivo)",
    dominios: "É o Trono irradiador do Amor Divino e da Concepção da Vida em todos os sentidos. Como \"Mãe da Concepção\" ela estimula a união matrimonial, e como Trono Mineral ela favorece a conquista da riqueza espiritual e a abundância material.",
    desc: "Oxum está assentada no polo positivo do Trono do Amor."
  },
  {
    nome: "Oxumaré",
    saudacao: "Arroboboi",
    cores: "Azul, furta-cor, lilás e azul celeste",
    trono: "Trono do Amor (polo negativo/cósmico)",
    dominios: "Seus principais Fatores são o Diluidor e o Renovador, pois a Energia de Oxumaré se movimenta por meio de uma onda dupla: uma onda dilui as negatividades dos seres e a outra onda, simultaneamente, os renova. Quando alimentamos ódio, ciúmes, ressentimentos e mágoas ou dificuldades no campo da sexualidade, podemos pedir a Ele que dilua esses sentimentos negativos e renove o nosso íntimo, curando esses bloqueios indesejáveis.",
    desc: "Oxumaré está assentado no polo negativo do Trono do Amor."
  },
  {
    nome: "Oxóssi",
    saudacao: "Okê Arô",
    cores: "Verde, azul escuro e magenta",
    trono: "Trono do Conhecimento (polo positivo)",
    dominios: "Atua em nossa inteligência, conhecimento, sabedoria e curiosidade em nosso mental em aprender como um todo. Ele estimula a vontade em nós que é necessária para conquistarmos a prosperidade.",
    desc: "Oxóssi está assentado no polo positivo do Trono do Conhecimento."
  },
  {
    nome: "Obá",
    saudacao: "Akiro Obá Yê!",
    cores: "Magenta, dourado e vermelho",
    trono: "Trono do Conhecimento (polo negativo/cósmico)",
    dominios: "Como divindade cósmica responsável por paralisar os excessos cometidos pelas pessoas que dominam o conhecimento religioso, uma de suas funções é paralisar os conhecimentos viciados e aquietar os seres antes que cometam erros irreparáveis. Atrai e paralisa os seres que estão se desvirtuando no caminho do Conhecimento, desenvolve o raciocínio e a capacidade de assimilação mental da realidade visível.",
    desc: "Obá é regida pelos elementos terra e vegetal, e forma com Oxóssi a terceira linha de Umbanda Sagrada, que rege o Conhecimento. Oxóssi está assentado no polo positivo e irradiante desta linha e Obá está assentada em seu polo negativo ou cósmico, que é absorvente. Ela atua de forma silenciosa e vai paralisando os seres que dão mau uso ao dom do raciocínio e aos conhecimentos adquiridos, atuando preferencialmente no campo religioso."
  },
  {
    nome: "Ogum",
    saudacao: "Patakori Ogum ou Ogum Yê!",
    cores: "Azul escuro, prateado, vermelho",
    trono: "Trono da Lei e da Ordem (polo positivo)",
    dominios: "É sinônimo de lei e de ordem porque ele tanto aplica a Lei quanto ordena a evolução dos seres, não permitindo que alguém tome uma direção errada. Por isto ele é chamado de \"O Senhor dos Caminhos\" (das direções); seu outro aspecto divino é o de aplicador \"religioso\" da Lei Maior. Ogum é vital para quem quer conseguir vencer as suas batalhas com força, coragem e determinação, sempre está de \"ronda\" para proteger os injustiçados.",
    desc: "Exu é Guardião, verdadeiro \"policial\" do astral inferior. Ogum está assentado no polo positivo do Trono da Lei e da Ordem."
  },
  {
    nome: "Iansã",
    saudacao: "Eparrei!",
    cores: "Amarelo, dourado, vermelho-coral",
    trono: "Trono da Lei e da Ordem (polo negativo/cósmico)",
    dominios: "É a senhora dos ventos e das tempestades, é o temporal que desaba e a ventania que faz tudo balançar. Ela é o próprio sentido de direção da lei; é um mistério que só entra na vida de um ser, caso a direção que este esteja dando à sua evolução e a sua religiosidade não siga a linha reta traçada pela Lei Maior. Ela é o ar que areja nosso emocional e nos proporciona um novo sentido da vida e uma nova direção ou meio de vida, renovando a fé na mente e no coração dos seres.",
    desc: "Iansã está assentada no polo negativo do Trono da Lei e da Ordem."
  },
  {
    nome: "Xangô",
    saudacao: "Kaô Kabecilê",
    cores: "Marrom claro, dourado, vermelho",
    trono: "Trono da Justiça (polo positivo)",
    dominios: "Seu campo de atuação preferencial é a razão, despertando nos seres o senso de equilíbrio e equidade, pois só conscientizando e despertando para os reais valores da vida a evolução se processa num fluir contínuo. Irradia Justiça o tempo todo, de forma passiva não forçando ninguém a vivenciá-la, mas sustentando a todos que a buscam.",
    desc: "Xangô está assentado no polo positivo do Trono da Justiça."
  },
  {
    nome: "Egunitá",
    saudacao: "Kali Yê, minha Mãe!",
    cores: "Laranja, dourado e vermelho",
    trono: "Trono da Justiça (polo negativo/cósmico)",
    dominios: "Orixá consumidora dos vícios e dos desequilíbrios; purificadora dos meios ambientes religiosos (templos), das casas (moradas) e do íntimo dos seres (sentimentos). Nos rituais, ela é evocada para purificar os seres viciados, as magias negras, as injustiças, etc. Representa a chama purificadora da justiça divina, que ilumina o caminho dos justos e pulveriza as más intenções dos injustos.",
    desc: "Egunitá está assentada no polo negativo do Trono da Justiça."
  },
  {
    nome: "Obaluaê",
    saudacao: "Atotô",
    cores: "Branco, prateado, violeta e branco/preto",
    trono: "Trono da Evolução (polo positivo)",
    dominios: "Evoluir significa crescer, aprimorar, lapidar, transformar, crescer mentalmente, passar de um estágio a outro, seguir em uma linha da vida de forma contínua e estável. Significa uma renovação contínua do ser, uma reposição constante de valores, deixando para trás conhecimentos ultrapassados, hábitos e costumes inadequados, atitudes e posturas velhas e decadentes.",
    desc: "Obaluaê é o Orixá que atua na Evolução e seu campo preferencial é aquele que sinaliza as passagens de um nível vibratório ou estágio da evolução para outro. É o \"Senhor das Passagens\" de um plano para outro, de uma dimensão para a outra, e mesmo do espírito para a carne e vice-versa. Nanã decanta os espíritos que irão reencarnar e Obaluaê estabelece o cordão energético que une o espírito ao corpo (feto)."
  },
  {
    nome: "Nanã Buruquê",
    saudacao: "Saluba Nanã",
    cores: "Lilás, azul claro e roxo",
    trono: "Trono da Evolução (polo negativo/cósmico)",
    dominios: "É a orixá que rege sobre a maturidade e seu campo preferencial de atuação é o racional dos seres. Age decantando-os de seus vícios e desequilíbrios mentais e preparando-os para uma nova vida, mais equilibrada. Ela desfaz os excessos e decanta, ou enterra, os vícios.",
    desc: "Nanã Buruquê é representada como a grande avó, de energia amorosa e feminina — é a Ela que clamamos quando precisamos nos auto-perdoar e nos libertar do passado. Ela representa o colo que aconchega, acolhendo amorosamente nossas dores para nos ajudar a transformá-las com sabedoria. É Ela quem faz esquecer, é Ela quem deixa morrer para renascer. Data festiva: 26 de julho. Sincretismo religioso: Nossa Senhora Sant'Ana. Instrumento: Vassoura de palha ou Ibiri (cetro de palha da costa, com talos de dendezeiro e búzios). Pedra: Ametista. Oferendas: Velas brancas, roxas e rosas; flores brancas e lilases, champanhe rosé, calda de ameixa ou de figo; melancia, uva, figo, ameixa e melão, mingau de sagu, milho branco e arroz, tudo depositado à beira de um lago ou mangue."
  },
  {
    nome: "Iemanjá",
    saudacao: "Odoyá ou Odocyabá",
    cores: "Branco azulado, prateado cristalino, azul profundo (anil) e azul claro",
    trono: "Trono da Geração (polo positivo)",
    dominios: "É a orixá maior, doadora da vida e dona do ponto de força da natureza, o mar, santuário aberto, onde tudo é levado para ser purificado e depois devolvido. Foi gerada na qualidade criativa e geradora do criador Olorum e é a criatividade e a geração em si mesma. Rege sobre a geração e simboliza a maternidade, o amparo materno. A energia salina das sete águas de Yemanjá cura enfermidades do espírito, queima larvas astrais e irradia energias purificadoras para o nosso organismo.",
    desc: "Iemanjá está assentada no polo positivo do Trono da Geração, a sétima Linha de Umbanda."
  },
  {
    nome: "Omolu",
    saudacao: "Atotô",
    cores: "Vermelho, preto, roxo, branco",
    trono: "Trono da Geração (polo negativo/cósmico)",
    dominios: "Omolu não traz a morte, como alguns parecem imaginar. Na verdade, Ele representa \"a morte\" daquilo que atenta contra o Sentido da Vida e da Geração. E Omolu também não traz a doença. Ele traz, sim, \"a morte\" da doença, do desequilíbrio e do vício, para viabilizar a restauração da saúde geral dos seres desvirtuados e desequilibrados (saúde espiritual, moral, mental, emocional e física). Ele é um Orixá da Cura.",
    desc: "Omulú é o Orixá Cósmico assentado no polo negativo (absorvedor) da Linha da Geração, que é a sétima Linha de Umbanda, onde polariza com o Orixá Universal Yemanjá. Omolu representa \"a morte\" no sentido de trazer o fim a um estado de doença ou de desequilíbrio; e sempre para a preservação da Vida, no sentido mais elevado da palavra."
  },
  {
    nome: "Exu",
    saudacao: "Laroiê ou Mojubá",
    cores: "Preto e vermelho",
    trono: "Esquerda da Umbanda",
    dominios: "Exu é Guardião, verdadeiro \"policial\" do astral inferior, contendo ataques oriundos do baixo-astral, protegendo as casas que realizam trabalho espiritual de qualquer tipo. São também grandes desobsessores, realizando desobsessões dificílimas, recolhem e manipulam facilmente energias densas sendo muito bons para o \"descarrego\" e limpeza espiritual, além de cortarem e desmancharem as nefastas magias negativas. Também fazem maravilhosos trabalhos de cura.",
    desc: "Exu é sem sombra de dúvida a divindade mais incompreendida de todas. Taxado muitas vezes de Diabo ou demônio, Exu é cultuado em muitas e muitas culturas com outros nomes. Na África ele é cultuado como Exu, que vem do Yorubá e quer dizer esfera. Exu não é o Diabo nem o demônio. Por isso o chamamos de Exu de Lei, pois trabalha dentro da Lei da criação e dentro da Lei Religiosa de Umbanda, sendo assim NUNCA PRESTANDO-SE PARA TRABALHOS NEGATIVOS DENTRO DE UM VERDADEIRO TERREIRO DE UMBANDA! Laroyê Exu! Exu Mojibá!"
  },
  {
    nome: "Pomba Gira",
    saudacao: "Laroiê, Salve as moças ou Pombagira Saravá",
    cores: "Vermelho e preto",
    trono: "Esquerda da Umbanda",
    dominios: "",
    desc: ""
  }
];

const DATAS_SAGRADAS = [
  { nome:"Dia de Ogum / São Jorge", data:"23/04", orixa:"Ogum", santo:"São Jorge", tipo:"Dia de Orixá", desc:"Dia consagrado a Ogum, o guerreiro que abre caminhos." },
  { nome:"Fundação da Umbanda", data:"15/11", orixa:"Umbanda (Geral)", santo:"", tipo:"Data da Umbanda", desc:"Em 15 de novembro de 1908, Zélio de Moraes incorporou o Caboclo das Sete Encruzilhadas, dando origem à Umbanda." },
  { nome:"Dia de Iemanjá", data:"02/02", orixa:"Iemanjá", santo:"Nossa Senhora dos Navegantes", tipo:"Dia de Orixá", desc:"Maior celebração de Iemanjá. Oferendas são levadas ao mar." },
  { nome:"Dia de Oxum / N. Sra. Aparecida", data:"08/12", orixa:"Oxum", santo:"Nossa Senhora Aparecida", tipo:"Dia de Orixá", desc:"Flores amarelas e mel são as oferendas preferidas de Oxum." },
  { nome:"Dia de Iansã / Santa Bárbara", data:"04/12", orixa:"Iansã", santo:"Santa Bárbara", tipo:"Dia de Orixá", desc:"Dia da guerreira Iansã. Muito cultuado no Nordeste." },
  { nome:"Dia de Omulu / Obaluaê", data:"16/08", orixa:"Omulu / Obaluaê", santo:"São Roque", tipo:"Dia de Orixá", desc:"Pipoca é jogada para saudar e pedir proteção de Omulu." },
  { nome:"Dia de Xangô / São João", data:"29/06", orixa:"Xangô", santo:"São João / São Pedro", tipo:"Dia de Orixá", desc:"Festa junina e dia de Xangô, o Orixá da justiça e dos trovões." },
  { nome:"Dia dos Pretos Velhos", data:"13/05", orixa:"Preto Velho", santo:"São Benedito", tipo:"Dia de Orixá", desc:"13 de maio, abolição da escravatura. Dia de homenagem aos Pretos Velhos." },
  { nome:"Dia do Índio / Caboclos", data:"19/04", orixa:"Caboclo", santo:"São Sebastião", tipo:"Dia de Orixá", desc:"Dia dos Caboclos, espíritos indígenas que trabalham na Umbanda." },
  { nome:"Dia de Oxalá / N. Sra. do Bonfim", data:"06/01", orixa:"Oxalá", santo:"Nosso Senhor do Bonfim", tipo:"Dia de Orixá", desc:"Tudo é branco neste dia — paz, pureza e renovação." },
  { nome:"Dia de Nanã / Sant'Ana", data:"26/07", orixa:"Nanã", santo:"Sant'Ana", tipo:"Dia de Orixá", desc:"Dia de respeito aos ancestrais e à sabedoria dos mais velhos." },
  { nome:"Dia de Exu / São Bartolomeu", data:"24/08", orixa:"Exu", santo:"São Bartolomeu", tipo:"Dia de Orixá", desc:"Neste dia se abrem os caminhos e se pede licença ao guardião das encruzilhadas." },
  { nome:"Dia de Cosme e Damião / Ibejis", data:"27/09", orixa:"Umbanda (Geral)", santo:"Santos Cosme e Damião", tipo:"Data Católica", desc:"Dia das crianças espirituais (Ibejis / Erês). Doce é distribuído." },
  { nome:"Finados — Dia dos Eguns", data:"02/11", orixa:"Iansã", santo:"", tipo:"Data da Umbanda", desc:"Dia de homenagear os Eguns (espíritos ancestrais) e pedir proteção a Iansã." },
  { nome:"Dia de Oxumaré", data:"24/08", orixa:"Oxumaré", santo:"São Bartolomeu", tipo:"Dia de Orixá", desc:"Dia do Orixá do arco-íris. Oferendas coloridas e mel." },
  { nome:"Ano Novo de Umbanda — Virada", data:"31/12", orixa:"Umbanda (Geral)", santo:"", tipo:"Data da Umbanda", desc:"A virada do ano é muito importante na Umbanda. Banho de ervas, roupas brancas e agradecimento pelos ciclos encerrados." }
];

const REZAS = [
  {
    titulo: "Juramento de Fé da Umbanda Sagrada",
    categoria: "Oração",
    texto: `Eu creio na existência de um Deus único, onipotente, onisciente, oniquerente e onipresente.

Eu creio na existência dos sagrados Orixás, as divindades de Deus às quais Ele confiou as suas qualidades Divinas e que são os seres superiores responsáveis pela conscientização de sua infinita obra colocada à disposição de todos os seres, de todas as criaturas e de todas as espécies que Ele criou.

Eu creio que cada um dos sagrados Orixás é uma divindade unigênita dotada do poder Divino de transmitir sua qualidade e caráter Divino aos seres, às criaturas e às espécies. Este fato os distingue como auxiliares diretos do Criador do Universo e Divinos pais dos seres.

Eu creio na existência de uma essência viva e Divina ou corpo etérico de Deus, por meio do qual se manifestam tanto suas divindades quanto os espíritos que incorporam nas sessões religiosas umbandistas.

Eu creio na imortalidade dos espíritos e na capacidade de se comunicarem com os encarnados.

Eu creio na capacidade dos espíritos de atuarem sobre os encarnados e de influenciá-los positiva ou negativamente.

Eu creio na existência da incorporação mediúnica e no benefício que os espíritos luzeiros trazem a todos os encarnados quando incorporam em seus mediadores umbandistas.

Eu creio na evolução dos espíritos e no aperfeiçoamento consciencial que a religião Umbanda proporciona a todos os seus fiéis, adeptos e seguidores.

Eu creio na existência de múltiplas faculdades mediúnicas e esforçar-me-ei no estudo e no entendimento delas.

Eu creio na existência de uma evolução contínua de toda a criação Divina e creio que só por intermédio do estudo, da dedicação e do aprendizado poderei ser útil a essa evolução.

Eu creio que, por ter sido gerado por Deus e por ter sido qualificado por uma de suas divindades, sou um ser de origem Divina e dotado de múltiplas faculdades, as quais desenvolverei e aperfeiçoarei.

Eu creio em Deus, em suas divindades, nos senhores Orixás, e creio em mim mesmo, pois também sou um ser de origem Divina e sou dotado de inteligência, de raciocínio e da razão para poder diferenciar o bom do ruim, o certo do errado, o justo do injusto, o Divino do profano.

Amém!`
  },
  {
    titulo: "Oração de Abertura dos Trabalhos",
    categoria: "Abertura",
    texto: `Salve Deus Pai, Criador do universo!
Salve Jesus Cristo, Mestre dos mestres!
Salve todos os Orixás, divindades do axé!
Salve os Guias, Mentores e Protetores desta Casa!

Nós vos pedimos que abençoeis estes trabalhos.
Que a luz do Pai Oxalá ilumine este terreiro.
Que os Caboclos e Pretos Velhos tragam sua sabedoria.
Que os Exus guardem as porteiras.
Que a corrente seja forte, unida e harmoniosa.

Que nenhuma energia contrária adentre este espaço sagrado.
Que cada filho presente seja protegido, abençoado e iluminado.
Que os consulentes que aqui chegam encontrem conforto, cura e orientação.

Em nome de Deus e de toda a falange de luz:
Que assim seja!
Axé!`
  },
  {
    titulo: "Oração de Fechamento dos Trabalhos",
    categoria: "Encerramento",
    texto: `Senhor Deus, agradecemos por mais uma gira de luz.
Agradecemos aos Orixás por sua presença e proteção.
Agradecemos aos Guias e Entidades pelo trabalho de caridade realizado.
Agradecemos aos médiuns pela entrega e dedicação.
Agradecemos aos consulentes pela fé e confiança.

Pedimos que cada um que esteve aqui presente leve em seu coração
a paz, a força e a luz que foi trabalhada nesta noite.

Que os portais sejam fechados com harmonia.
Que os espíritos que vieram para receber ajuda sejam encaminhados.
Que a egrégora desta casa seja preservada e fortalecida.

Saravá a todos os Orixás!
Saravá aos Guias e Entidades!
Saravá a este Templo e seus filhos!

Axé! Axé! Axé!`
  },
  {
    titulo: "Oração ao Anjo da Guarda",
    categoria: "Proteção",
    texto: `Meu Anjo da Guarda,
mensageiro de Deus,
guardião da minha alma,
protetor do meu caminho.

Em nome de Deus Pai, Filho e Espírito Santo,
e de todos os Orixás e Guias de luz,
peço que estejais sempre ao meu lado.

Protegei meu corpo e meu espírito.
Iluminai minha mente e meu coração.
Guardai minha corrente mediúnica.
Afastai de mim toda energia contrária.

No momento da incorporação e da desincorporação,
sede o escudo que me protege.
No cotidiano, sede a voz que me orienta.
Na escuridão, sede a luz que me guia.

Gratidão, meu Anjo, por cada dia de proteção.
Que sua luz permaneça sempre comigo.
Amém. Axé!`
  },
  {
    titulo: "Oração de Proteção para o Médium",
    categoria: "Proteção",
    texto: `Senhor Deus, protejai este seu filho/filha.
Oxalá, pai de todos, abençoai este caminho.
Guias de luz, fortalecei esta corrente.

Que meu ori esteja sempre protegido.
Que meu campo energético esteja sempre fechado para energias negativas.
Que minha mente esteja clara e aberta apenas para a luz.
Que meu coração esteja puro e disposto para a caridade.

Afastai de mim o orgulho e a vaidade.
Dai-me humildade para servir sem esperar recompensa.
Dai-me paciência para aprender com cada lição.
Dai-me discernimento para reconhecer a verdade.

Que eu seja instrumento de cura, paz e amor.
Que cada pessoa que eu tocar sinta a luz do Criador.
Que minha mediunidade seja sempre usada para o bem.

Axé!`
  },
  {
    titulo: "Ponto de Defumação — Umbanda tem Fundamento",
    categoria: "Ponto Cantado",
    texto: `Umbanda tem fundamento,
é preciso preparar.
Com incenso e com pemba,
vou meu templo defumar.

Que a fumaça sagrada
limpe tudo por aqui.
Que os espíritos de luz
venham trabalhar aqui.

Saravá, saravá,
saravá todo povo de Deus.
Saravá, saravá,
saravá os Orixás dos céus.`
  },
  {
    titulo: "Oração pelos Eguns — Dia de Finados",
    categoria: "Eguns",
    texto: `Eparrei Oyá! Iansã, senhora dos ventos e dos mortos!

Pedimos que sejais guia e proteção para os Eguns que vagam ainda sem luz.
Que cada espírito que ainda não encontrou seu caminho
seja acolhido, orientado e encaminhado para a evolução.

Para os nossos antepassados — pedimos paz e luz.
Para os que sofreram e ainda carregam as marcas da carne — pedimos alívio.
Para os que ainda não sabem que partiram — pedimos esclarecimento.
Para os obsessores — pedimos misericórdia e encaminhamento.

Que Iansã abra os portais para que todos encontrem a luz.
Que os Exus guardem as porteiras e não deixem entrar o que não deve.
Que este dia de homenagem aos Eguns seja de paz para os dois planos — o físico e o espiritual.

Saluba! Eparrei! Axé!`
  }
];

const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const proxSegunda = (semanas) => { const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() + ((1 - d.getDay() + 7) % 7) + semanas); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const agora = (h) => ({ toDate: () => new Date(Date.now() - h * 3600e3) });

export const COLECOES = {
  orixas: ORIXAS,
  datasagradas: DATAS_SAGRADAS,
  ensinamentos: [],   // vêm de data/ensinamentos.json (publicações do grupo)
  // Ervas do compilado "Ervas e Banhos de Ervas - Nosso Terreiro" (posts do grupo). Só o que está lá.
  ervas: [
    {
      "nome": "Abre-caminho",
      "categoria": "Citada por Orixá",
      "orixa": "Oxóssi",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Alecrim",
      "categoria": "Morna",
      "orixa": "Oxalá",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Alevante",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Alfavaca",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Alfavaca roxa",
      "categoria": "Citada por Orixá",
      "orixa": "Nanã",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Alfazema",
      "categoria": "Morna · Fria (intuição e mediunidade)",
      "orixa": "Oxalá, Iemanjá",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Esta erva aparece em mais de um grupo conforme o uso. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Anis",
      "categoria": "Fria",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Arruda",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Babosa",
      "categoria": "Citada por Orixá",
      "orixa": "Obaluaiê / Omulu",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Baleeira",
      "categoria": "Citada por Orixá",
      "orixa": "Xangô",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Boldo",
      "categoria": "Morna",
      "orixa": "Oxalá",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Buchinha do norte",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Café",
      "categoria": "Fria (masculina)",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Camomila",
      "categoria": "Morna · Fria (calmante)",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Esta erva aparece em mais de um grupo conforme o uso. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Canela",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Capim-cidreira",
      "categoria": "Morna · Fria",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Esta erva aparece em mais de um grupo conforme o uso. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Casca de alho e de cebola",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Colônia",
      "categoria": "Citada por Orixá",
      "orixa": "Oxum, Iemanjá",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Comigo-ninguém-pode",
      "categoria": "Quente",
      "orixa": "Ogum",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Cravo-da-índia",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Erva de bicho",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Erva-doce",
      "categoria": "Citada por Orixá",
      "orixa": "Oxum",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Espada de São Jorge",
      "categoria": "Quente",
      "orixa": "Ogum",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Eucalipto",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Folha-de-vintém",
      "categoria": "Citada por Orixá",
      "orixa": "Oxum",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Fumo",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Gengibre",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Girassol",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Guiné",
      "categoria": "Quente",
      "orixa": "Oxóssi",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Hibisco",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Hortelã",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Jasmim",
      "categoria": "Fria",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Lança de São Jorge",
      "categoria": "Citada por Orixá",
      "orixa": "Ogum",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Louro",
      "categoria": "Morna · Fria (masculina)",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Esta erva aparece em mais de um grupo conforme o uso. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Malva",
      "categoria": "Fria (feminina)",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Mamona",
      "categoria": "Quente",
      "orixa": "Oxalá",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Manjericão",
      "categoria": "Morna · Fria",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Esta erva aparece em mais de um grupo conforme o uso. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Manjericão roxo",
      "categoria": "Citada por Orixá",
      "orixa": "Oxóssi, Nanã",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Melissa",
      "categoria": "Fria (calmante)",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Mentruz",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Pata-de-vaca",
      "categoria": "Citada por Orixá",
      "orixa": "Oxum",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Pimentas",
      "categoria": "Quente",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas quentes limpam e eliminam energias negativas. Usadas em banhos de descarrego e no dia da gira. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Quebra-pedra",
      "categoria": "Citada por Orixá",
      "orixa": "Xangô",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Rosa branca",
      "categoria": "Morna · Fria (intuição e mediunidade)",
      "orixa": "Iemanjá",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Esta erva aparece em mais de um grupo conforme o uso. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Rosa vermelha",
      "categoria": "Fria (feminina)",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas frias atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Samambaia",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Sete sangrias",
      "categoria": "Citada por Orixá",
      "orixa": "Obaluaiê / Omulu",
      "ingredientes": "",
      "modo": "",
      "obs": "Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    },
    {
      "nome": "Sálvia",
      "categoria": "Morna",
      "orixa": "",
      "ingredientes": "",
      "modo": "",
      "obs": "Ervas mornas reenergizam depois da limpeza e podem ser usadas no dia a dia, inclusive sozinhas. Fonte: posts do grupo Nosso Terreiro (compilado de 17/12/2026)."
    }
  ],

  rezas: REZAS,
  eventos: [],   // as giras de segunda aparecem sozinhas
  limpeza: [],   // a limpeza aparece pelo revezamento dos grupos (js/agenda.js)
  grupos: [
    { nome: "Exemplo: Curimba", desc: "Grupo de exemplo", membrosEmails: [], membrosUids: [] }
  ],
  comunidade: [
    { texto: "Exemplo: aqui qualquer pessoa da casa pode deixar um recado curto para os outros, como num mural.", curtidas: [], autorUid: "demo", autorNome: "Exemplo", autorPapel: "", criadoEm: agora(1) },
    { texto: "Exemplo: alguém sabe de qual ponto é esse trecho? Posso perguntar aqui e quem souber responde.", curtidas: ["a", "b"], autorUid: "demo", autorNome: "Exemplo", autorPapel: "", criadoEm: agora(5) },
    { texto: "Exemplo: obrigada a quem ajudou na limpeza segunda!", curtidas: ["a"], autorUid: "demo", autorNome: "Exemplo", autorPapel: "", criadoEm: agora(30) }
  ],
  avisos: [
    { titulo: "Exemplo: ponto novo na aba Pontos Cantados", texto: "Quando a curimba cadastra um ponto, o aviso sai sozinho aqui.", tipo: "ponto", fixado: false, autorUid: "demo", autorNome: "Exemplo", autorPapel: "curimba", criadoEm: agora(2) },
    { titulo: "Exemplo: aviso fixado da casa", texto: "O pai e a mainha podem fixar avisos no topo do mural.", tipo: "geral", fixado: true, autorUid: "demo", autorNome: "Exemplo", autorPapel: "pai", criadoEm: agora(30) }
  ]
};
