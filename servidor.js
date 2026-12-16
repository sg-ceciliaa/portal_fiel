const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}


function carregarEstudantes() {
    const texto = fs.readFileSync(
        __dirname + "/dados/torcedores.json", "utf-8"
    );
    return JSON.parse(texto);
}

function autenticar(torcedor, senha) {
    const estudantes = carregarEstudantes();
    for (let i = 0; i < estudantes.length; i++) {
        const estudante = estudantes[i];
        if (estudante.torcedor === torcedor &&
            estudante.senha === senha) {
            return estudante;
        }
    }
    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(estudante) {
    let linhas = "";
    let somaMedias = 0;
    let totalAssistidos = 0;
    let saldo = 50;
    const jogos = estudante.jogos;
    saldo = saldo
    for (let i = 0; i < jogos.length; i++) {
        const d = jogos[i];
        const media = (d.nota1 + d.nota2) / 2;
        somaMedias += media;
        totalAssistidos += d.assistidos;
        let classe = "ok";
        if (media < 7) {
            classe = "alerta";
        }
        linhas += `
            <tr>
                <td>${escaparHTML(d.nome)}</td>
                <td>${d.nota1.toFixed(1)}</td>
                <td>${d.nota2.toFixed(1)}</td>
                <td class="${classe}">${media.toFixed(2)}</td>
                <td>${d.assistidos}</td>
            </tr>`;
    }
    let mediaGeral = "—";
    if (jogos.length > 0) {
        mediaGeral = (somaMedias / jogos.length).toFixed(2);
    }
    let html = fs.readFileSync(
        __dirname + "/paginas/portal.html", "utf-8"
    );
    html = html.replace("{{NOME}}", () => escaparHTML(estudante.nome));
    html = html.replace("{{TORCEDOR}}", () => escaparHTML(estudante.torcedor));
    html = html.replace("{{ANO}}", () => escaparHTML(estudante.ano));
    html = html.replace("{{MEDIA}}", mediaGeral);
    html = html.replace("{{TOTAL}}", jogos.length);
    html = html.replace("{{ASSISTIDOS}}", totalAssistidos);
    html = html.replace("{{SALDO}}", () => escaparHTML(estudante.saldo));
    html = html.replace("{{JOGOS}}", () => linhas);
    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");
    requisicao.on("data", function (parte) {
        dados += parte;
    });
    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const torcedor = formulario.get("torcedor");
            const senha = formulario.get("senha");
            const estudante = autenticar(torcedor, senha);
            resposta.setHeader("Cache-Control", "no-store");
            if (estudante === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "paginas/erro.html",
                    "text/html; charset=utf-8", 401);
            } else {
                console.log("Acesso autorizado: " + estudante.torcedor);
                const html = gerarPortal(estudante);
                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });
                resposta.end(html);
            }
        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    if (requisicao.method === "GET") {
        if (requisicao.url === "/" || requisicao.url === "/index.html") {
            enviarArquivo(resposta, "index.html", "text/html; charset=utf-8");
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8");
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8");
            return;
        }
    } else if (requisicao.method === "POST" && requisicao.url === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }
    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1");
console.log("Servidor iniciado em http://localhost:3000");
//curso virou ano