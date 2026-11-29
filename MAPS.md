# Mappe e votazione

Sono disponibili quattro mappe: **Isola Vulcanica**, **Ghiacciaio**, **Deserto delle Rovine** e **Foresta Sospesa**.

Nel party online ogni giocatore può cambiare voto prima dell'avvio. Il voto è unico per utente e viene aggiornato se si sceglie un'altra mappa; la funzione RPC controlla appartenenza al party, stato `waiting` e identificativo della mappa. In caso di parità viene usata la mappa con il primo voto registrato; in assenza di voti resta `vulcano`.

Per attivare il backend eseguire `supabase/minecraften_maps.sql` dopo lo schema principale. Il client carica `maps.js` da `config.js` e salva la preferenza locale in `mk_map`.
