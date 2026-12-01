
/* ===== LOGIN DE USUÁRIO ===== */

const formularioLogin = document.getElementById("formulario-login");

const emailLogin = document.getElementById("email-login");
const senhaLogin = document.getElementById("senha-login");

const mensagemLogin = document.getElementById("mensagem-login");

const chaveUsuarioLogado = "litTuneUsuarioLogado";


/* ===== MOSTRAR MENSAGENS ===== */

function mostrarMensagem(texto, tipo) {
    mensagemLogin.textContent = texto;
    mensagemLogin.className = "mensagem-autenticacao " + tipo;
}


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
