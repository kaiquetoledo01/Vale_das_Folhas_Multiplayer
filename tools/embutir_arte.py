"""Incorpora a arte e seu carregador no HTML jogável."""

from base64 import b64encode
from json import dumps
from pathlib import Path
import sys


PUBLIC = Path(__file__).resolve().parents[1] / "public"
INDEX = PUBLIC / "index.html"
ARTE = PUBLIC / "arte"
IMAGENS = ("posto-nevado", "cenario", "viajantes", "criaturas", "itens", "neve")


def inserir(html, nome, conteudo):
    inicio = f"<!-- INICIO {nome} -->"
    fim = f"<!-- FIM {nome} -->"
    if html.count(inicio) != 1 or html.count(fim) != 1:
        raise ValueError(f"Marcadores inválidos em index.html: {nome}")
    antes, resto = html.split(inicio, 1)
    _, depois = resto.split(fim, 1)
    return f"{antes}{inicio}\n{conteudo}\n{fim}{depois}"


def main():
    sys.path.insert(0, str(PUBLIC.parent))
    from aventura import load_world

    mundo = load_world()
    aventura = dumps({
        "maps": mundo["maps"],
        "dungeons": {k: v for k, v in mundo["dgInfo"].items() if v.get("expedition")},
        "types": mundo["types"],
        "combat": mundo["combate"],
        "journeys": mundo["jornadas"],
    }, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = INDEX.read_text(encoding="utf-8")
    estilo = (ARTE / "inverno.css").read_text(encoding="utf-8").strip()
    atlas = (ARTE / "atlas.js").read_text(encoding="utf-8").strip()
    modulos = ("inverno.js", "preferencias.js", "audio.js", "movimento.js", "mapas.js", "jornadas.js", "combate.js")
    carregadores = "\n".join(
        f"<script>\n{(ARTE / nome).read_text(encoding='utf-8').strip()}\n</script>"
        for nome in modulos
    )
    imagens = {nome: b64encode((ARTE / f"{nome}.webp").read_bytes()).decode("ascii") for nome in IMAGENS}
    dados = dumps(imagens, separators=(",", ":"))
    scripts = (
        f'<script id="invernoImagens" type="application/json">{dados}</script>\n'
        f'<script id="valeAventuraDados" type="application/json">{aventura}</script>\n'
        f"<script>\n{atlas}\n</script>\n{carregadores}"
    )
    html = inserir(html, "ESTILO INVERNO", f"<style>\n{estilo}\n</style>")
    html = inserir(html, "ARTE INVERNO", scripts)
    with INDEX.open("w", encoding="utf-8", newline="\n") as arquivo:
        arquivo.write(html)


if __name__ == "__main__":
    main()
