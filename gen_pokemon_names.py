"""Génère assets/pokemon-fr.js depuis le CSV PokeAPI (noms FR + EN)."""
import csv
import json
import sys
import unicodedata


def key(name: str) -> str:
    """Clé de recherche : minuscules, sans accents ni séparateurs (♀/♂ conservés)."""
    name = unicodedata.normalize("NFKD", name)
    name = "".join(c for c in name if not unicodedata.combining(c))
    name = name.lower()
    for ch in " \t.-'’:":
        name = name.replace(ch, "")
    return name


def main(src: str, out: str) -> None:
    languages = {"fr": {}, "en": {}}
    with open(src, newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            lang_id = row["local_language_id"]
            if lang_id == "5":
                languages["fr"][int(row["pokemon_species_id"])] = row["name"]
            elif lang_id == "9":
                languages["en"][int(row["pokemon_species_id"])] = row["name"]

    fr = sorted(languages["fr"].items())
    en = sorted(languages["en"].items())
    max_id = max([i for i, _ in fr] + [i for i, _ in en])

    seen = {}
    for species_id, name in fr:
        seen.setdefault(key(name), []).append((species_id, name))
    collisions = {k: v for k, v in seen.items() if len(v) > 1}

    payload = {
        "fr": [[name, species_id] for species_id, name in fr],
        "en": [[name, species_id] for species_id, name in en],
    }
    with open(out, "w", encoding="utf-8", newline="\n") as handle:
        handle.write("// Généré depuis PokeAPI (pokemon_species_names.csv) — ne pas éditer à la main.\n")
        handle.write("window.POKEMON_NAMES = ")
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))
        handle.write(";\n")

    print(f"FR: {len(fr)} | EN: {len(en)} | id max: {max_id} | collisions FR: {len(collisions)}")
    for k, v in list(collisions.items())[:10]:
        print("  collision:", k, v)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
