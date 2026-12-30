/** Récupère les fichiers d'un glisser-déposer, dossiers compris. */
export async function fichiersDeposes(transfert: DataTransfer): Promise<File[]> {
  // Les entrées doivent être lues tout de suite : elles disparaissent après l'événement.
  const entrees = [...transfert.items].map((i) => i.webkitGetAsEntry?.()).filter((e) => e != null);
  if (!entrees.length) return [...transfert.files];
  const parcourir = async (e: FileSystemEntry): Promise<File[]> => {
    if (e.isFile) {
      return new Promise((ok) => (e as FileSystemFileEntry).file((f) => ok([f]), () => ok([])));
    }
    const lecteur = (e as FileSystemDirectoryEntry).createReader();
    const contenu: FileSystemEntry[] = [];
    // Le navigateur rend les dossiers par paquets, jusqu'à un paquet vide.
    for (;;) {
      const paquet = await new Promise<FileSystemEntry[]>((ok) => lecteur.readEntries(ok, () => ok([])));
      if (!paquet.length) break;
      contenu.push(...paquet);
    }
    return (await Promise.all(contenu.map(parcourir))).flat();
  };
  const trouves = (await Promise.all(entrees.map(parcourir))).flat();
  return trouves.filter((f) => !f.name.startsWith("."));
}
