# Templo Pai Tuiamissu — Grimório Digital

Plataforma web privada desenvolvida para os membros da corrente do **Templo Pai Tuiamissu**, terreiro de Umbanda Sagrada.

Reúne num só lugar tudo o que a casa precisa: consultar pontos cantados durante a gira, guardar ensinamentos dos guias, registar as propriedades das ervas e rezas, acompanhar o calendário de trabalhos espirituais e gerir a escala de limpeza do terreiro.

O acesso é restrito — novos membros solicitam entrada e o pai de santo aprova manualmente. Cada função (filho de santo, ogã, ekedi…) tem permissões diferentes dentro da plataforma.

Funciona como PWA instalável no celular, com suporte offline.

## Estrutura do repositório

```
.
├── terreiro/                  # O app (é esta pasta que vai para o ar)
│   ├── index.html             # Tela de entrada (login desativado por enquanto)
│   ├── dashboard.html         # App principal
│   ├── admin.html, perfil.html
│   ├── seed.html              # Carga inicial de dados (uso interno, não vai para o site)
│   ├── manifest.json, sw.js   # Instalação no celular e uso sem internet
│   ├── firestore.rules        # Regras de segurança do banco
│   ├── css/  js/  data/       # Estilos, código e conteúdo (pontos, ensinamentos)
│   └── importar/              # Migração de membros (uso único do administrador)
├── docs/auditoria-conteudo.md # De onde vem cada conteúdo do app
└── .gitignore
```

## Tecnologias

- **Frontend**: HTML5 + CSS3 + JavaScript (ES Modules) — sem framework
- **Backend**: Firebase (Authentication, Firestore, Hosting)
- **PWA**: Service Worker + Web App Manifest
- **Migração de membros**: Node.js + `firebase-admin` (uso único)

## Como rodar localmente

### Aplicação web

Basta servir a pasta `terreiro/` com qualquer servidor HTTP estático:

```bash
# Python (já instalado no macOS)
cd terreiro
python3 -m http.server 8080
# Acesse http://localhost:8080
```

> **Atenção**: a app usa módulos ES (`type="module"`) — abrir `index.html`
> diretamente como `file://` não funciona; é necessário um servidor HTTP.

### Migração de membros (uso único, só o administrador)

```bash
cd terreiro/importar
npm install
# Coloque a chave de serviço nesta pasta (NÃO versionar) e veja o que seria feito:
node migrar-membros.js --chave ./chave.json --papel email@exemplo.com=pai
# Para gravar de verdade, acrescente --aplicar
```

## ⚠️ Segurança

| Arquivo | Status |
|---|---|
| `terreiro/js/firebase-config.js` | ✅ Config pública do SDK web — seguro para versionar |
| `terreiro/importar/*-adminsdk-*.json` | 🚫 **NUNCA versionar** — chave de serviço com acesso admin |
| `google-services.json` | 🚫 **NUNCA versionar** — credencial Android/GCP |

O `.gitignore` já protege esses arquivos. Se a chave de serviço tiver sido
exposta anteriormente, revogue-a imediatamente em
**Google Cloud Console → IAM → Contas de serviço**.

## Deploy

```bash
# Instale a Firebase CLI se ainda não tiver
npm install -g firebase-tools
firebase login
cd terreiro
firebase deploy --only hosting
```
