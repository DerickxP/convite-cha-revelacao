"""Gera um link personalizado do convite para cada convidado.

Uso:
  python3 ferramentas/gerar-links.py convidados.txt

`convidados.txt`: um nome por linha (linhas vazias e que começam com # são ignoradas).
Saída: `links.csv` (nome;link) e `links.txt` (mensagem pronta para colar no WhatsApp).
"""
import csv
import sys
import urllib.parse

SITE = 'https://derickxp.github.io/convite-cha-revelacao/'
MENSAGEM = (
    '{nome}, você é nosso convidado(a) especial para o Chá Revelação da Antonella ou do Lucca! 🧸\n'
    'Domingo, 10 de janeiro, às 10h.\n'
    'Abra seu convite aqui: {link}'
)

def main(caminho):
    with open(caminho, encoding='utf-8') as f:
        nomes = [l.strip() for l in f if l.strip() and not l.startswith('#')]
    if not nomes:
        sys.exit('Nenhum nome encontrado em ' + caminho)

    with open('links.csv', 'w', newline='', encoding='utf-8') as csvf, open('links.txt', 'w', encoding='utf-8') as txt:
        w = csv.writer(csvf, delimiter=';')
        w.writerow(['nome', 'link'])
        for nome in nomes:
            link = SITE + '?convidado=' + urllib.parse.quote(nome)
            w.writerow([nome, link])
            txt.write(MENSAGEM.format(nome=nome.split()[0], link=link) + '\n\n' + '-' * 40 + '\n\n')
    print(f'{len(nomes)} links gerados em links.csv e links.txt')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'convidados.txt')
