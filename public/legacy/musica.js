
/* ===== CONFIGURAÇÕES INICIAIS ===== */

const botaoTema = document.getElementById("botao-tema");

const chavePlaylists = "litTunePlaylists";
const chavePlataformas = "litTunePlataformas";

let playlists = JSON.parse(localStorage.getItem(chavePlaylists)) || [];
let playlistAtual = null;
let musicaAtual = 0;
let audio = new Audio();

let youtubeAtivo = false;
let youtubePausado = false;
let spotifyAtivo = false;

const dialogoMusica = document.getElementById("dialogo-musica");
const tituloDialogoMusica = document.getElementById("titulo-dialogo-musica");
const descricaoDialogoMusica = document.getElementById("descricao-dialogo-musica");
const corpoDialogoMusica = document.getElementById("corpo-dialogo-musica");
const notificacaoMusica = document.getElementById("notificacao-musica");
let temporizadorNotificacao;

function abrirDialogoMusica(titulo, descricao, conteudo) {
    tituloDialogoMusica.textContent = titulo;
    descricaoDialogoMusica.textContent = descricao;
    descricaoDialogoMusica.hidden = !descricao;
    corpoDialogoMusica.replaceChildren(conteudo);

    if (!dialogoMusica.open) {
        dialogoMusica.showModal();
    }

    if (window.lucide) {
        lucide.createIcons();
    }

    corpoDialogoMusica
        .querySelector("input, textarea, button")
        ?.focus();
}

function fecharDialogoMusica() {
    if (dialogoMusica.open) {
        dialogoMusica.close();
    }
}

function mostrarNotificacaoMusica(mensagem, tipo = "sucesso") {
    window.clearTimeout(temporizadorNotificacao);
    notificacaoMusica.textContent = mensagem;
    notificacaoMusica.dataset.tipo = tipo;
    notificacaoMusica.hidden = false;

    temporizadorNotificacao = window.setTimeout(() => {
        notificacaoMusica.hidden = true;
    }, 4000);
}

function criarCampoDialogo({
    nome,
    rotulo,
    placeholder,
    tipo = "text",
    multiline = false,
    maxLength,
    required = false
}) {
    const campo = document.createElement("label");
    campo.className = "campo-dialogo-musica";

    const texto = document.createElement("span");
    texto.textContent = rotulo;

    const entrada = document.createElement(multiline ? "textarea" : "input");
    if (!multiline) {
        entrada.type = tipo;
    }
    entrada.name = nome;
    entrada.placeholder = placeholder;
    entrada.autocomplete = "off";
    if (required) {
        entrada.setAttribute("aria-required", "true");
    }
    if (maxLength) {
        entrada.maxLength = maxLength;
    }

    campo.append(texto, entrada);
    return { campo, entrada };
}

function criarFormularioDialogo(campos, textoAcao, aoEnviar) {
    const formulario = document.createElement("form");
    formulario.className = "formulario-dialogo-musica";
    formulario.noValidate = true;

    const entradas = {};
    campos.forEach(configuracao => {
        const { campo, entrada } = criarCampoDialogo(configuracao);
        entradas[configuracao.nome] = entrada;
        formulario.appendChild(campo);
    });

    const mensagemErro = document.createElement("p");
    mensagemErro.className = "erro-formulario-dialogo";
    mensagemErro.setAttribute("role", "alert");
    mensagemErro.tabIndex = -1;
    mensagemErro.hidden = true;
    formulario.appendChild(mensagemErro);

    const acoes = document.createElement("div");
    acoes.className = "acoes-formulario-dialogo";

    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "botao-dialogo-secundario";
    cancelar.textContent = "Cancelar";
    cancelar.addEventListener("click", fecharDialogoMusica);

    const enviar = document.createElement("button");
    enviar.type = "submit";
    enviar.className = "botao-dialogo-principal";
    enviar.textContent = textoAcao;

    acoes.append(cancelar, enviar);
    formulario.appendChild(acoes);

    formulario.addEventListener("submit", evento => {
        evento.preventDefault();
        mensagemErro.hidden = true;

        const valores = Object.fromEntries(
            Object.entries(entradas).map(([nome, entrada]) => [
                nome,
                entrada.value.trim()
            ])
        );
        const erro = aoEnviar(valores);

        if (erro) {
            mensagemErro.textContent = erro;
            mensagemErro.hidden = false;
            mensagemErro.focus();
        }
    });

    return formulario;
}

function criarOpcaoDialogo(icone, titulo, descricao, aoSelecionar, desabilitada = false) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "opcao-dialogo-musica";
    botao.disabled = desabilitada;
    botao.innerHTML = `
        <span class="icone-opcao-dialogo"><i data-lucide="${icone}"></i></span>
        <span class="texto-opcao-dialogo">
            <strong></strong>
            <small></small>
        </span>
        <i data-lucide="chevron-right" class="seta-opcao-dialogo"></i>
    `;
    botao.querySelector("strong").textContent = titulo;
    botao.querySelector("small").textContent = descricao;
    botao.addEventListener("click", aoSelecionar);
    return botao;
}

dialogoMusica.querySelector(".fechar-dialogo-musica")
    .addEventListener("click", fecharDialogoMusica);

dialogoMusica.addEventListener("click", evento => {
    if (evento.target === dialogoMusica) {
        fecharDialogoMusica();
    }
});

/* ===== MODO CLARO E ESCURO ===== */

function atualizarTema() {
    const modoEscuro = localStorage.getItem("tema") === "escuro";

    document.body.classList.toggle("modo-escuro", modoEscuro);

    if (botaoTema) {
        botaoTema.innerHTML = modoEscuro
            ? '<i data-lucide="sun" class="icone-tema"></i>'
            : '<i data-lucide="moon" class="icone-tema"></i>';

        botaoTema.setAttribute(
            "aria-label",
            modoEscuro ? "Ativar modo claro" : "Ativar modo escuro"
        );
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}

if (botaoTema) {
    botaoTema.addEventListener("click", function () {
        const modoEscuro = document.body.classList.contains("modo-escuro");

        localStorage.setItem(
            "tema",
            modoEscuro ? "claro" : "escuro"
        );

        atualizarTema();
    });
}

/* ===== SALVAR PLAYLISTS ===== */

function salvarPlaylists() {
    localStorage.setItem(
        chavePlaylists,
        JSON.stringify(playlists)
    );
}

/* ===== PLAYLISTS INICIAIS ===== */

function carregarPlaylists() {
    if (playlists.length === 0) {
        const cartoes = document.querySelectorAll(".cartao-playlist");

        cartoes.forEach((cartao, indice) => {
            const titulo = cartao.querySelector("h3").textContent;
            const descricao = cartao.querySelector("p").textContent;

            playlists.push({
                id: Date.now() + indice,
                nome: titulo,
                descricao: descricao,
                musicas: []
            });
        });

        salvarPlaylists();
    }

    mostrarPlaylists();
}

/* ===== MOSTRAR PLAYLISTS ===== */

function mostrarPlaylists() {
    const grade = document.querySelector(".grade-playlists");

    if (!grade) return;

    grade.innerHTML = "";

    playlists.forEach((playlist, indice) => {
        const cartao = document.createElement("article");

        cartao.className = "cartao-playlist";

        const classes = [
            "capa-romance",
            "capa-fantasia",
            "capa-calma",
            "capa-misterio"
        ];

        cartao.innerHTML = `
            <div class="capa-playlist ${classes[indice % classes.length]}">
                <i data-lucide="music"></i>
            </div>

            <h3></h3>
            <p></p>
        `;

        cartao.querySelector("h3").textContent = playlist.nome;

        cartao.querySelector("p").textContent =
            `${playlist.musicas.length} música(s)`;

        cartao.addEventListener("click", function () {
            abrirPlaylist(playlist.id);
        });

        grade.appendChild(cartao);
    });

    if (window.lucide) {
        lucide.createIcons();
    }
}

/* ===== CRIAR PLAYLIST ===== */

function abrirFormularioPlaylist() {
    const formulario = criarFormularioDialogo(
        [
            {
                nome: "nome",
                rotulo: "Nome da playlist",
                placeholder: "Ex.: Leituras tranquilas",
                required: true,
                maxLength: 60
            },
            {
                nome: "descricao",
                rotulo: "Descrição",
                placeholder: "Conte um pouco sobre essa seleção",
                multiline: true,
                maxLength: 180
            }
        ],
        "Criar playlist",
        valores => {
            if (!valores.nome) {
                return "Dê um nome para sua playlist.";
            }

            playlists.push({
                id: Date.now(),
                nome: valores.nome,
                descricao: valores.descricao || "Minha playlist",
                musicas: []
            });

            salvarPlaylists();
            mostrarPlaylists();
            fecharDialogoMusica();
            mostrarNotificacaoMusica(
                "Playlist criada. Abra o cartão para adicionar músicas."
            );
            return "";
        }
    );

    abrirDialogoMusica(
        "Criar uma playlist",
        "Dê um nome à sua seleção e personalize-a com uma descrição.",
        formulario
    );
    formulario.querySelector("input").focus();
}

const botaoCriar = document.querySelector(".botao-criar-playlist");

if (botaoCriar) {
    botaoCriar.addEventListener("click", abrirFormularioPlaylist);
}

/* ===== ABRIR PLAYLIST ===== */

function abrirPlaylist(id) {
    playlistAtual = playlists.find(
        playlist => playlist.id === id
    );

    if (!playlistAtual) return;

    const acoes = document.createElement("div");
    acoes.className = "opcoes-lista-dialogo";
    acoes.append(
        criarOpcaoDialogo(
            "circle-plus",
            "Adicionar música",
            "Escolha YouTube, Spotify ou um link de áudio.",
            adicionarMusica
        ),
        criarOpcaoDialogo(
            "play",
            "Reproduzir playlist",
            "Comece a ouvir esta seleção.",
            reproduzirPlaylist,
            playlistAtual.musicas.length === 0
        ),
        criarOpcaoDialogo(
            "list-music",
            "Ver músicas",
            `${playlistAtual.musicas.length} música(s) nesta playlist.`,
            mostrarMusicas
        )
    );

    abrirDialogoMusica(
        playlistAtual.nome,
        playlistAtual.musicas.length
            ? `${playlistAtual.musicas.length} música(s) na playlist.`
            : "Sua playlist está pronta para receber músicas.",
        acoes
    );
}

/* ===== IDENTIFICAR LINKS DO YOUTUBE ===== */

function extrairIdYoutube(link) {
    try {
        const url = new URL(link);
        const host = url.hostname.replace(/^www\./, "");

        if (host === "youtu.be") {
            return url.pathname.slice(1).split("/")[0] || null;
        }

        if (
            host === "youtube.com" ||
            host === "m.youtube.com" ||
            host === "music.youtube.com"
        ) {
            if (url.pathname === "/watch") {
                return url.searchParams.get("v");
            }

            const partes = url.pathname.split("/");

            if (["embed", "shorts", "live"].includes(partes[1])) {
                return partes[2] || null;
            }
        }
    } catch {
        return null;
    }

    return null;
}

/* ===== IDENTIFICAR LINKS DO SPOTIFY ===== */

function extrairSpotify(link) {
    try {
        const url = new URL(link.trim());

        if (
            url.hostname !== "open.spotify.com" &&
            url.hostname !== "www.spotify.com"
        ) {
            return null;
        }

        const partes = url.pathname
            .split("/")
            .filter(Boolean);

        const tipos = [
            "track",
            "album",
            "playlist",
            "artist",
            "episode",
            "show"
        ];

        const indice = partes.findIndex(parte =>
            tipos.includes(parte)
        );

        if (indice === -1 || !partes[indice + 1]) {
            return null;
        }

        const id = partes[indice + 1];

        if (!/^[a-zA-Z0-9]+$/.test(id)) {
            return null;
        }

        return {
            tipo: partes[indice],
            id: id
        };

    } catch {
        return null;
    }
}

/* ===== ADICIONAR MÚSICA ===== */

function abrirFormularioMusica(tipo) {
    if (!playlistAtual) return;

    const fontes = {
        youtube: {
            nome: "YouTube",
            descricao: "Cole o link de um vídeo ou faixa do YouTube.",
            placeholder: "https://youtu.be/..."
        },
        spotify: {
            nome: "Spotify",
            descricao: "Cole o link de uma faixa, álbum ou playlist.",
            placeholder: "https://open.spotify.com/track/..."
        },
        audio: {
            nome: "Link de áudio",
            descricao: "Cole um endereço HTTPS direto para um arquivo de áudio.",
            placeholder: "https://exemplo.com/musica.mp3"
        }
    };
    const fonte = fontes[tipo];
    if (!fonte) return;

    const formulario = criarFormularioDialogo(
        [
            {
                nome: "nome",
                rotulo: "Nome da música",
                placeholder: "Ex.: Uma canção para ler",
                required: true,
                maxLength: 80
            },
            {
                nome: "artista",
                rotulo: "Artista (opcional)",
                placeholder: "Nome do artista",
                maxLength: 80
            },
            {
                nome: "link",
                rotulo: `Link do ${fonte.nome}`,
                placeholder: fonte.placeholder,
                tipo: "url",
                required: true
            }
        ],
        "Adicionar à playlist",
        valores => {
            if (!valores.nome) {
                return "Informe o nome da música.";
            }
            if (!valores.link) {
                return "Cole o link da música para continuar.";
            }

            const artista = valores.artista || "Artista desconhecido";
            let novaMusica;

            if (tipo === "youtube") {
                const videoId = extrairIdYoutube(valores.link);
                if (!videoId) {
                    return "Esse link não parece ser de um vídeo válido do YouTube.";
                }
                novaMusica = {
                    nome: valores.nome,
                    artista,
                    tipo,
                    videoId
                };
            } else if (tipo === "spotify") {
                const spotify = extrairSpotify(valores.link);
                if (!spotify) {
                    return "Esse link não parece ser uma faixa ou playlist válida do Spotify.";
                }
                novaMusica = {
                    nome: valores.nome,
                    artista,
                    tipo,
                    spotifyTipo: spotify.tipo,
                    spotifyId: spotify.id
                };
            } else {
                try {
                    const endereco = new URL(valores.link);
                    if (endereco.protocol !== "https:") {
                        return "Use um link HTTPS para adicionar um arquivo de áudio.";
                    }
                    novaMusica = {
                        nome: valores.nome,
                        artista,
                        tipo,
                        arquivo: endereco.href
                    };
                } catch {
                    return "Informe um endereço válido para o arquivo de áudio.";
                }
            }

            playlistAtual.musicas.push(novaMusica);
            salvarPlaylists();
            mostrarPlaylists();
            fecharDialogoMusica();
            mostrarNotificacaoMusica("Música adicionada à playlist.");
            return "";
        }
    );

    abrirDialogoMusica(
        `Adicionar pelo ${fonte.nome}`,
        fonte.descricao,
        formulario
    );
    formulario.querySelector("input").focus();
}

function adicionarMusica() {
    if (!playlistAtual) return;

    const opcoes = document.createElement("div");
    opcoes.className = "opcoes-lista-dialogo";
    opcoes.append(
        criarOpcaoDialogo(
            "play",
            "YouTube",
            "Adicionar um vídeo ou faixa.",
            () => abrirFormularioMusica("youtube")
        ),
        criarOpcaoDialogo(
            "headphones",
            "Spotify",
            "Adicionar uma faixa ou playlist.",
            () => abrirFormularioMusica("spotify")
        ),
        criarOpcaoDialogo(
            "music-2",
            "Link de áudio",
            "Adicionar um arquivo de áudio por HTTPS.",
            () => abrirFormularioMusica("audio")
        )
    );

    abrirDialogoMusica(
        "De onde vem sua música?",
        "Escolha uma origem para adicionar uma faixa à playlist.",
        opcoes
    );
}

/* ===== MOSTRAR MÚSICAS ===== */

function mostrarMusicas() {
    if (!playlistAtual) return;

    const conteudo = document.createElement("div");
    if (playlistAtual.musicas.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "estado-vazio-dialogo";
        vazio.textContent = "Esta playlist ainda não tem músicas.";
        conteudo.appendChild(vazio);
    } else {
        const lista = document.createElement("ul");
        lista.className = "lista-musicas-dialogo";

        playlistAtual.musicas.forEach((musica, indice) => {
            const item = document.createElement("li");
            const informacoes = document.createElement("div");
            const nome = document.createElement("strong");
            const artista = document.createElement("span");
            const reproduzir = document.createElement("button");

            informacoes.className = "informacoes-musica-dialogo";
            nome.textContent = musica.nome;
            artista.textContent = musica.artista;
            informacoes.append(nome, artista);

            reproduzir.type = "button";
            reproduzir.className = "tocar-musica-dialogo";
            reproduzir.setAttribute("aria-label", `Reproduzir ${musica.nome}`);
            reproduzir.innerHTML = '<i data-lucide="play"></i>';
            reproduzir.addEventListener("click", () => {
                musicaAtual = indice;
                fecharDialogoMusica();
                tocarMusica();
            });

            item.append(informacoes, reproduzir);
            lista.appendChild(item);
        });

        conteudo.appendChild(lista);
    }

    const acoes = document.createElement("div");
    acoes.className = "acoes-lista-dialogo";

    const voltar = document.createElement("button");
    voltar.type = "button";
    voltar.className = "botao-dialogo-secundario";
    voltar.textContent = "Voltar";
    voltar.addEventListener("click", () => abrirPlaylist(playlistAtual.id));

    const adicionar = document.createElement("button");
    adicionar.type = "button";
    adicionar.className = "botao-dialogo-principal";
    adicionar.textContent = "Adicionar música";
    adicionar.addEventListener("click", adicionarMusica);

    acoes.append(voltar, adicionar);
    conteudo.appendChild(acoes);

    abrirDialogoMusica(
        `Músicas de ${playlistAtual.nome}`,
        `${playlistAtual.musicas.length} música(s) na playlist.`,
        conteudo
    );
}

/* ===== PLAYER DE MÚSICA ===== */

function criarPlayer() {
    const player = document.createElement("section");

    player.id = "player-musica";

    player.innerHTML = `
        <div class="informacoes-player">
            <div class="mini-capa-player">
                <i data-lucide="music"></i>
            </div>

            <div class="dados-musica">
                <strong id="nome-musica-player">Nenhuma música</strong>
                <span id="artista-musica-player">Escolha uma playlist</span>
            </div>
        </div>

        <div class="controles-player">
            <div class="botoes-player">
                <button id="musica-anterior" aria-label="Música anterior">
                    <i data-lucide="skip-back"></i>
                </button>

                <button id="botao-play-pause" aria-label="Reproduzir">
                    <i data-lucide="play"></i>
                </button>

                <button id="proxima-musica" aria-label="Próxima música">
                    <i data-lucide="skip-forward"></i>
                </button>
            </div>

            <div class="barra-tempo-player">
                <span id="tempo-atual">0:00</span>

                <input
                    type="range"
                    id="progresso-musica"
                    min="0"
                    max="100"
                    value="0"
                >

                <span id="duracao-musica">0:00</span>
            </div>
        </div>

        <div class="volume-player">
            <i data-lucide="volume-2"></i>

            <input
                type="range"
                id="volume-musica"
                min="0"
                max="1"
                step="0.01"
                value="0.7"
            >
        </div>
    `;

    const videoContainer = document.createElement("div");

    videoContainer.id = "video-youtube-container";
    videoContainer.hidden = true;

    const spotifyContainer = document.createElement("div");

    spotifyContainer.id = "spotify-container";
    spotifyContainer.hidden = true;

    const paginaMusica = document.querySelector(".pagina-musica");

    if (paginaMusica) {
        paginaMusica.appendChild(videoContainer);
        paginaMusica.appendChild(spotifyContainer);
    }

    document.body.appendChild(player);

    if (window.lucide) {
        lucide.createIcons();
    }

    document.body.style.paddingBottom = "115px";

    document.getElementById("botao-play-pause")
        .addEventListener("click", alternarReproducao);

    document.getElementById("musica-anterior")
        .addEventListener("click", musicaAnterior);

    document.getElementById("proxima-musica")
        .addEventListener("click", proximaMusica);

    document.getElementById("volume-musica")
        .addEventListener("input", function () {
            audio.volume = Number(this.value);
        });

    document.getElementById("progresso-musica")
        .addEventListener("input", function () {
            if (audio.duration && !youtubeAtivo && !spotifyAtivo) {
                audio.currentTime =
                    (Number(this.value) / 100) * audio.duration;
            }
        });
}

/* ===== REPRODUZIR PLAYLIST ===== */

function reproduzirPlaylist() {
    if (!playlistAtual || playlistAtual.musicas.length === 0) {
        mostrarNotificacaoMusica(
            "Adicione uma música à playlist antes de reproduzir.",
            "informacao"
        );
        return;
    }

    fecharDialogoMusica();
    musicaAtual = 0;
    tocarMusica();
}

/* ===== TOCAR MÚSICA ===== */

function tocarMusica() {
    if (!playlistAtual || playlistAtual.musicas.length === 0) {
        return;
    }

    const musica = playlistAtual.musicas[musicaAtual];

    const videoContainer = document.getElementById(
        "video-youtube-container"
    );

    const spotifyContainer = document.getElementById(
        "spotify-container"
    );

    const player = document.getElementById("player-musica");

    document.getElementById("nome-musica-player").textContent =
        musica.nome;

    document.getElementById("artista-musica-player").textContent =
        musica.artista;

    document.getElementById("tempo-atual").textContent = "0:00";
    document.getElementById("duracao-musica").textContent = "0:00";
    document.getElementById("progresso-musica").value = 0;

    audio.pause();
    audio.removeAttribute("src");
    audio.load();

    videoContainer.hidden = true;
    videoContainer.innerHTML = "";

    spotifyContainer.hidden = true;
    spotifyContainer.innerHTML = "";

    youtubeAtivo = false;
    youtubePausado = false;
    spotifyAtivo = false;

    player.classList.remove(
        "youtube-ativo",
        "spotify-ativo"
    );

    /* YOUTUBE */

    if (musica.tipo === "youtube") {
        youtubeAtivo = true;

        videoContainer.hidden = false;

        const origem = encodeURIComponent(window.location.origin);

        videoContainer.innerHTML = `
            <iframe
                src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(musica.videoId)}?autoplay=1&rel=0&enablejsapi=1&origin=${origem}"
                title="Reprodução de ${musica.nome.replace(/"/g, "&quot;")}"
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerpolicy="strict-origin-when-cross-origin"
                allowfullscreen>
            </iframe>
        `;

        player.classList.add("youtube-ativo");

        atualizarBotaoPlayer();

        return;
    }

    /* SPOTIFY */

    if (musica.tipo === "spotify") {
        spotifyAtivo = true;

        spotifyContainer.hidden = false;

        const altura = musica.spotifyTipo === "track" ? 152 : 352;

        spotifyContainer.innerHTML = `
            <iframe
                src="https://open.spotify.com/embed/${encodeURIComponent(musica.spotifyTipo)}/${encodeURIComponent(musica.spotifyId)}?utm_source=generator"
                width="100%"
                height="${altura}"
                frameborder="0"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy">
            </iframe>
        `;

        player.classList.add("spotify-ativo");

        atualizarBotaoPlayer();

        return;
    }

    /* ARQUIVO DE ÁUDIO */

    audio.src = musica.arquivo;

    audio.volume = Number(
        document.getElementById("volume-musica").value
    );

    audio.play()
        .then(() => atualizarBotaoPlayer())
        .catch(() => {
            mostrarNotificacaoMusica(
                "Não foi possível reproduzir esse áudio. Verifique o link.",
                "erro"
            );

            atualizarBotaoPlayer();
        });
}

/* ===== PLAY E PAUSA ===== */

function alternarReproducao() {
    if (spotifyAtivo) {
        mostrarNotificacaoMusica(
            "Use os controles do Spotify para reproduzir ou pausar.",
            "informacao"
        );
        return;
    }

    if (youtubeAtivo) {
        const iframe = document.querySelector(
            "#video-youtube-container iframe"
        );

        if (!iframe) return;

        const comando = youtubePausado ? "playVideo" : "pauseVideo";

        iframe.contentWindow.postMessage(
            JSON.stringify({
                event: "command",
                func: comando,
                args: []
            }),
            "https://www.youtube-nocookie.com"
        );

        youtubePausado = !youtubePausado;

        atualizarBotaoPlayer();

        return;
    }

    if (!audio.src) {
        if (playlistAtual && playlistAtual.musicas.length > 0) {
            tocarMusica();
        } else {
            mostrarNotificacaoMusica(
                "Escolha uma playlist com músicas para começar.",
                "informacao"
            );
        }

        return;
    }

    if (audio.paused) {
        audio.play()
            .then(() => atualizarBotaoPlayer())
            .catch(() => {
                mostrarNotificacaoMusica(
                    "Não foi possível reproduzir o áudio.",
                    "erro"
                );
            });
    } else {
        audio.pause();
        atualizarBotaoPlayer();
    }
}

/* ===== ATUALIZAR BOTÃO DO PLAYER ===== */

function atualizarBotaoPlayer() {
    const botao = document.getElementById("botao-play-pause");

    if (!botao) return;

    let pausado;

    if (youtubeAtivo) {
        pausado = youtubePausado;
    } else if (spotifyAtivo) {
        pausado = true;
    } else {
        pausado = audio.paused;
    }

    botao.innerHTML = pausado
        ? '<i data-lucide="play"></i>'
        : '<i data-lucide="pause"></i>';

    botao.setAttribute(
        "aria-label",
        pausado ? "Reproduzir" : "Pausar"
    );

    if (window.lucide) {
        lucide.createIcons();
    }
}

/* ===== PRÓXIMA MÚSICA ===== */

function proximaMusica() {
    if (!playlistAtual || playlistAtual.musicas.length === 0) return;

    audio.pause();

    musicaAtual++;

    if (musicaAtual >= playlistAtual.musicas.length) {
        musicaAtual = 0;
    }

    tocarMusica();
}

/* ===== MÚSICA ANTERIOR ===== */

function musicaAnterior() {
    if (!playlistAtual || playlistAtual.musicas.length === 0) return;

    audio.pause();

    musicaAtual--;

    if (musicaAtual < 0) {
        musicaAtual = playlistAtual.musicas.length - 1;
    }

    tocarMusica();
}

/* ===== TEMPO DA MÚSICA ===== */

function formatarTempo(segundos) {
    if (!Number.isFinite(segundos)) return "0:00";

    const minutos = Math.floor(segundos / 60);
    const restante = Math.floor(segundos % 60);

    return `${minutos}:${String(restante).padStart(2, "0")}`;
}

audio.addEventListener("timeupdate", function () {
    const progresso = document.getElementById("progresso-musica");

    if (!progresso || !audio.duration || youtubeAtivo || spotifyAtivo) {
        return;
    }

    progresso.value = (audio.currentTime / audio.duration) * 100;

    document.getElementById("tempo-atual").textContent =
        formatarTempo(audio.currentTime);
});

audio.addEventListener("loadedmetadata", function () {
    if (youtubeAtivo || spotifyAtivo) return;

    document.getElementById("duracao-musica").textContent =
        formatarTempo(audio.duration);
});

audio.addEventListener("ended", proximaMusica);

audio.addEventListener("pause", function () {
    if (!youtubeAtivo && !spotifyAtivo) {
        atualizarBotaoPlayer();
    }
});

audio.addEventListener("play", function () {
    if (!youtubeAtivo && !spotifyAtivo) {
        atualizarBotaoPlayer();
    }
});

/* ===== CONECTAR SPOTIFY E YOUTUBE ===== */

function abrirFormularioPlataforma(nome, botao) {
    const formulario = criarFormularioDialogo(
        [
            {
                nome: "link",
                rotulo: `Link da sua playlist ou perfil do ${nome}`,
                placeholder: nome === "Spotify"
                    ? "https://open.spotify.com/..."
                    : "https://youtube.com/...",
                tipo: "url",
                required: true
            }
        ],
        "Salvar conexão",
        valores => {
            if (!valores.link) {
                return "Cole o link da sua playlist ou perfil.";
            }

            let url;
            try {
                url = new URL(valores.link);
            } catch {
                return "Confira o endereço e tente novamente.";
            }

            const host = url.hostname.toLowerCase();
            const ehSpotify =
                host === "spotify.com" ||
                host.endsWith(".spotify.com") ||
                host === "spotify.link";
            const ehYoutube =
                host === "youtube.com" ||
                host.endsWith(".youtube.com") ||
                host === "youtu.be";

            if (
                url.protocol !== "https:" ||
                (nome === "Spotify" && !ehSpotify) ||
                (nome === "YouTube" && !ehYoutube)
            ) {
                return `Informe um link HTTPS válido do ${nome}.`;
            }

            const plataformas = JSON.parse(
                localStorage.getItem(chavePlataformas)
            ) || {};
            plataformas[nome] = url.href;
            try {
                localStorage.setItem(
                    chavePlataformas,
                    JSON.stringify(plataformas)
                );
            } catch {
                return "Não foi possível salvar a conexão neste navegador.";
            }

            botao.textContent = "Abrir";
            fecharDialogoMusica();
            mostrarNotificacaoMusica(`${nome} conectado.`);
            return "";
        }
    );

    abrirDialogoMusica(
        `Conectar ${nome}`,
        `Salve um link do ${nome} para abrir suas músicas rapidamente.`,
        formulario
    );
    formulario.querySelector("input").focus();
}

function carregarPlataformas() {
    const plataformas =
        JSON.parse(localStorage.getItem(chavePlataformas)) || {};

    const botoes = document.querySelectorAll(
        ".cartao-plataforma button"
    );

    botoes.forEach(botao => {
        const cartao = botao.closest(".cartao-plataforma");
        const nome = cartao.querySelector("h3").textContent;
        const endereco = plataformas[nome];

        botao.textContent = endereco ? "Abrir" : "Conectar";

        botao.addEventListener("click", function () {
            const plataformasSalvas =
                JSON.parse(localStorage.getItem(chavePlataformas)) || {};

            if (plataformasSalvas[nome]) {
                window.open(
                    plataformasSalvas[nome],
                    "_blank",
                    "noopener,noreferrer"
                );

                return;
            }

            abrirFormularioPlataforma(nome, botao);
        });
    });
}

/* ===== BOTÃO DESTAQUE ===== */

const botaoDestaque = document.querySelector(".botao-reproduzir");

if (botaoDestaque) {
    botaoDestaque.addEventListener("click", function () {
        if (playlists.length === 0) {
            abrirFormularioPlaylist();
            return;
        }

        playlistAtual = playlists[0];

        if (playlistAtual.musicas.length > 0) {
            reproduzirPlaylist();
        } else {
            abrirPlaylist(playlistAtual.id);
        }
    });
}

/* ===== ABRIR PLAYLIST VINDO DO PERFIL ===== */

function abrirPlaylistDoPerfil() {
    const parametros = new URLSearchParams(window.location.search);
    const idRecebido = parametros.get("playlist");

    if (!idRecebido) return;

    const idPlaylist = Number(idRecebido);

    if (!Number.isSafeInteger(idPlaylist)) {
        mostrarNotificacaoMusica(
            "Não foi possível identificar essa playlist.",
            "erro"
        );
        return;
    }

    const playlistEncontrada = playlists.find(
        playlist => playlist.id === idPlaylist
    );

    if (!playlistEncontrada) {
        mostrarNotificacaoMusica(
            "Essa playlist não foi encontrada.",
            "erro"
        );
        return;
    }

    // Abre a playlist selecionada após carregar a página.
    abrirPlaylist(playlistEncontrada.id);

    // Remove o parâmetro da URL para evitar abrir novamente ao atualizar.
    window.history.replaceState(
        {},
        document.title,
        window.location.pathname
    );
}

/* ===== INICIALIZAÇÃO ===== */

carregarPlaylists();
criarPlayer();
carregarPlataformas();
atualizarTema();
abrirPlaylistDoPerfil();

console.log("LitTune Música carregado com sucesso! 🎵");
