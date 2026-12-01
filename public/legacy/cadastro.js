
/* ===== CADASTRO DE USUÁRIO ===== */

const formularioCadastro = document.getElementById("formulario-cadastro");

const nomeCadastro = document.getElementById("nome-cadastro");
const emailCadastro = document.getElementById("email-cadastro");
const senhaCadastro = document.getElementById("senha-cadastro");
const confirmarSenha = document.getElementById("confirmar-senha");

const mensagemCadastro = document.getElementById("mensagem-cadastro");

const chaveUsuarioLogado = "litTuneUsuarioLogado";


/* ===== MOSTRAR MENSAGENS ===== */

function mostrarMensagem(texto, tipo) {
    mensagemCadastro.textContent = texto;
    mensagemCadastro.className = "mensagem-autenticacao " + tipo;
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


/* ===== CADASTRAR USUÁRIO ===== */

formularioCadastro.addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const nome = nomeCadastro.value.trim();
    const email = emailCadastro.value.trim().toLowerCase();
    const senha = senhaCadastro.value;
    const confirmacao = confirmarSenha.value;

    // Verifica se os campos foram preenchidos
    if (!nome || !email || !senha || !confirmacao) {
        mostrarMensagem("Preencha todos os campos.", "erro");
        return;
    }

    // Verifica o tamanho da senha
    if (senha.length < 6) {
        mostrarMensagem("A senha precisa ter pelo menos 6 caracteres.", "erro");
        return;
    }

    // Verifica se as senhas são iguais
    if (senha !== confirmacao) {
        mostrarMensagem("As senhas não são iguais.", "erro");
        return;
    }

    try {
        const { data, error } = await window.litTuneAuth.signUp({
            name: nome,
            email: email,
            password: senha
        });

        if (error) {
            throw error;
        }

        if (!data.session) {
            mostrarMensagem(
                "Cadastro realizado! Confira seu e-mail para confirmar a conta antes de entrar.",
                "sucesso"
            );
            return;
        }

        const usuarioLogado = await window.litTuneAuth.getCurrentUser();
        localStorage.setItem(chaveUsuarioLogado, JSON.stringify(usuarioLogado));
        mostrarMensagem("Cadastro realizado com sucesso!", "sucesso");

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1000);
    } catch (erro) {
        console.error("Erro ao cadastrar usuário:", erro);
        mostrarMensagem(window.litTuneAuth.getAuthErrorMessage(erro), "erro");
    }
});


/* ===== ÍCONES ===== */

if (window.lucide) {
    lucide.createIcons();
}
