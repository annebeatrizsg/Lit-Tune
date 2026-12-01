
/* ===== LOGIN DE USUÁRIO ===== */

const formularioLogin = document.getElementById("formulario-login");

const emailLogin = document.getElementById("email-login");
const senhaLogin = document.getElementById("senha-login");
const novaSenhaLogin = document.getElementById("nova-senha-login");
const campoEmailLogin = document.getElementById("campo-email-login");
const campoSenhaLogin = document.getElementById("campo-senha-login");
const campoNovaSenhaLogin = document.getElementById("campo-nova-senha-login");
const botaoEsqueciSenha = document.getElementById("esqueci-senha-login");
const textoBotaoLogin = document.getElementById("texto-botao-login");
const textoAlternativo = document.querySelector(".texto-alternativo");
const tituloLogin = document.getElementById("titulo-login");
const descricaoLogin = document.getElementById("descricao-login");

const mensagemLogin = document.getElementById("mensagem-login");

const chaveUsuarioLogado = "litTuneUsuarioLogado";
let modoRedefinicaoSenha = false;


/* ===== MOSTRAR MENSAGENS ===== */

function mostrarMensagem(texto, tipo) {
    mensagemLogin.textContent = texto;
    mensagemLogin.className = "mensagem-autenticacao " + tipo;
}

function mostrarFormularioNovaSenha() {
    modoRedefinicaoSenha = true;
    campoEmailLogin.hidden = true;
    campoSenhaLogin.hidden = true;
    emailLogin.required = false;
    senhaLogin.required = false;
    campoNovaSenhaLogin.hidden = false;
    novaSenhaLogin.required = true;
    botaoEsqueciSenha.hidden = true;
    textoAlternativo.hidden = true;
    tituloLogin.textContent = "Crie uma nova senha";
    descricaoLogin.textContent = "Escolha uma senha com pelo menos 6 caracteres.";
    textoBotaoLogin.textContent = "Salvar nova senha";
    mostrarMensagem("Digite sua nova senha.", "");
}

if (window.litTuneAuth.isConfigured) {
    window.litTuneAuth.onAuthStateChange((evento) => {
        if (evento === "PASSWORD_RECOVERY") {
            mostrarFormularioNovaSenha();
        }
    });
}

if (window.litTuneAuth.isPasswordRecovery()) {
    mostrarFormularioNovaSenha();
}

botaoEsqueciSenha.addEventListener("click", async () => {
    const email = emailLogin.value.trim().toLowerCase();
    if (!email) {
        mostrarMensagem("Digite seu e-mail para receber o link de redefinição.", "erro");
        emailLogin.focus();
        return;
    }

    botaoEsqueciSenha.disabled = true;
    try {
        const { error } = await window.litTuneAuth.requestPasswordReset(email);
        if (error) throw error;
        mostrarMensagem(
            "Se houver uma conta com esse e-mail, enviaremos um link para redefinir a senha.",
            "sucesso"
        );
    } catch (erro) {
        console.error("Erro ao solicitar redefinição de senha:", erro);
        mostrarMensagem(window.litTuneAuth.getAuthErrorMessage(erro), "erro");
    } finally {
        botaoEsqueciSenha.disabled = false;
    }
});


/* ===== MOSTRAR OU ESCONDER SENHA ===== */

document.querySelectorAll(".mostrar-senha").forEach(botao => {
    botao.addEventListener("click", () => {
        const campo = document.getElementById(botao.dataset.alvo);

        if (campo.type === "password") {
            campo.type = "text";
            botao.innerHTML = '<i data-lucide="eye-off"></i>';
        } else {
            campo.type = "password";
            botao.innerHTML = '<i data-lucide="eye"></i>';
        }

        if (window.lucide) {
            lucide.createIcons();
        }
    });
});


/* ===== ENTRAR NA CONTA ===== */

formularioLogin.addEventListener("submit", async function(evento) {
    evento.preventDefault();

    if (modoRedefinicaoSenha) {
        const novaSenha = novaSenhaLogin.value;
        if (novaSenha.length < 6) {
            mostrarMensagem("A senha precisa ter pelo menos 6 caracteres.", "erro");
            return;
        }

        try {
            const { error } = await window.litTuneAuth.updatePassword(novaSenha);
            if (error) throw error;
            mostrarMensagem("Senha atualizada. Saindo da conta...", "sucesso");
            modoRedefinicaoSenha = false;
            campoNovaSenhaLogin.hidden = true;
            novaSenhaLogin.required = false;
            campoEmailLogin.hidden = false;
            campoSenhaLogin.hidden = false;
            emailLogin.required = true;
            senhaLogin.required = true;
            botaoEsqueciSenha.hidden = false;
            textoAlternativo.hidden = false;
            textoBotaoLogin.textContent = "Entrar na conta";
            novaSenhaLogin.value = "";
            try {
                await window.litTuneAuth.signOut();
            } catch (erroAoSair) {
                console.error("A senha foi alterada, mas não foi possível encerrar a sessão:", erroAoSair);
                mostrarMensagem(
                    "Senha atualizada. Saia da conta e entre novamente com a nova senha.",
                    "erro"
                );
                return;
            }
            window.location.replace("login.html");
            return;
        } catch (erro) {
            console.error("Erro ao redefinir senha:", erro);
            mostrarMensagem(window.litTuneAuth.getAuthErrorMessage(erro), "erro");
            return;
        }
    }

    const email = emailLogin.value.trim().toLowerCase();
    const senha = senhaLogin.value;

    // Verifica se os campos foram preenchidos
    if (!email || !senha) {
        mostrarMensagem("Preencha todos os campos.", "erro");
        return;
    }

    try {
        const { error } = await window.litTuneAuth.signIn({
            email: email,
            password: senha
        });

        if (error) {
            throw error;
        }

        const usuarioLogado = await window.litTuneAuth.getCurrentUser();
        localStorage.setItem(chaveUsuarioLogado, JSON.stringify(usuarioLogado));
        mostrarMensagem("Login realizado com sucesso!", "sucesso");

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1000);
    } catch (erro) {
        console.error("Erro ao entrar na conta:", erro);
        mostrarMensagem(window.litTuneAuth.getAuthErrorMessage(erro), "erro");
    }
});


/* ===== ÍCONES ===== */

if (window.lucide) {
    lucide.createIcons();
}
