# Minecraften

Minigioco **a squadre in 3D** su **isole volanti**, giocabile nel browser da **telefono, pieghevoli e PC**, offline contro i bot oppure **online con gli amici**.
Nessuna installazione: apri la pagina e gioca.

## Come si gioca
- Quattro squadre, ognuna con un'isola e un **nucleo** da proteggere. Se il nucleo viene rotto, quella squadra non rinasce più.
- **Tutti partono solo con il coltello.** Ferro, oro e diamanti si raccolgono dagli spawner al centro; le armi si comprano.
- **I negozi sono edifici sulla tua isola** (uno di oggetti e uno di potenziamenti): avvicinati e premi **E** (🛒 su telefono). Si usa solo il negozio della propria squadra.
  - **Armi:** Spada di ferro/diamante, Pistola primaria, Stecco Fling, Mitragliatrice, **Bazooka Lollolacustre**.
  - **Armatura** (3 livelli, resta anche se muori), **Blocchi** (lana, legno, ossidiana) per costruire e difendere il nucleo, **TNT**, **Mela d'oro**, **Pozione di velocità**, **Uova Ponte**.
  - **Potenziamenti** (diamanti): Salute, Potenza, Nucleo, **Trappola**, **Materiale Infinito**.
- Al centro: **vulcano** che erutta (la lava uccide), lucky block e 2 spawner di zombie.
- Se muori perdi **solo l'arma equipaggiata**: il resto dell'inventario resta tuo. Se cadi nel vuoto o nella lava la perdi allo stesso modo.
- I ponti sul vuoto si costruiscono lanciando un **Uovo Ponte**.
- Modalità: 1v1v1v1, 2v2v2v2, 3v3v3v3, 4v4v4v4.

## Controlli (stile Minecraft)
| | PC | Telefono / pieghevole |
|---|---|---|
| Muovi | WASD / frecce | stick sinistro |
| Guarda | mouse (clic per bloccare il cursore, Esc per uscire) | stick destro |
| Attacca | clic destro (configurabile) | 💥 |
| Usa oggetto / piazza blocco / lancia uovo / apri negozio guardandolo | clic sinistro (configurabile) | 🖐️ |
| Scegli oggetto | 1-9 o rotella | tocca la barra in basso |
| Inventario | E | 🎒 |
| Negozio (vicino al tuo edificio) | F | 🛒 |
| Salta | Spazio | |
| Cambia visuale (1ª/3ª persona) | C | 👁 |

**Impostazioni** (dal menu ⚙️): volumi (generale, effetti, musica), sensibilità, inversione dei pulsanti del mouse e dell'asse verticale, tasti personalizzabili, campo visivo, qualità grafica e **skin** (Esploratore, Ninja, Cavaliere, Robot, Pirata, Mago, Astronauta, Gattino). Tutto viene salvato nel browser. L'audio è sintetizzato in tempo reale (nessun file).

I **blocchi si impilano** fino a 5 in altezza: piazza più volte lo stesso blocco per costruire torri e muri; si rompe prima quello in cima.

Senza un'arma in mano si colpisce col coltello. Il **Uovo Ponte** si lancia e lascia dietro di sé un ponte di lana (i nemici possono romperlo). Gli acquisti sono a confezioni: lana ×16, legno ×16, ossidiana ×4, uovo ×1.

Il gioco si adatta in tempo reale allo schermo (anche aprendo/chiudendo un pieghevole o ruotando il telefono). Se il dispositivo non supporta WebGL parte automaticamente la versione 2D; aggiungi `?2d=1` all'indirizzo per forzarla.

## Online (account e party)
Registrati con **email, password e nome giocatore**, crea un party (fino a **4 amici**) e condividi il codice. I posti vuoti vengono riempiti dai **bot** dopo un po' di attesa. Il server è **Supabase**: tabelle e funzioni sono in `supabase/minecraften.sql` (tutte con prefisso `minecraften_`, protette da Row Level Security). La chiave `anon` in `config.js` è pubblica per progetto; la sicurezza dei dati dipende dalle policy RLS, non dal tenerla segreta.
Chi crea il party fa da host: la partita viene simulata da lui, quindi un host disonesto potrebbe barare (limite noto del modello peer-hosted).

## Licenza e crediti
Il codice e il design di gioco sono **CC0 1.0 Universal** (pubblico dominio): vedi [LICENSE](LICENSE).
Usa [three.js](https://threejs.org) r158 (licenza MIT, `vendor/three.LICENSE`) e [supabase-js](https://github.com/supabase/supabase-js) (MIT).
Gioco indipendente, non affiliato a Mojang Studios, Microsoft o Minecraft.


## Novità v8
- **Partita veloce** online (matchmaking pubblico per modalità, bot dopo 25 s).
- **Uovo Ponte alzato**: il ponte sale/scende secondo dove guardi e finisce quando l'uovo atterra su un'isola.
- Fix dei tasti del mouse incastrati (blocchi piazzati da soli).

## Novità v9
- **Nucleo**: quando esplode scaglia i giocatori vicini e toglie solo il respawn della squadra. 4 *stand* si accendono attorno: 4 **lingotti dell'Infinito** (uno per stand) riportano il nucleo, una volta sola.
- **Fornace** su ogni isola (lingotti di ferro/oro/Infinito; i lingotti servono per l'armatura 2 e 3).
- **Pozioni**: velocità, rigenerazione, forza, resistenza, invisibilità.
- **Schermata di morte**: chi ti ha eliminato, con quale arma, timer di respawn. Il mouse viene rilasciato se la morte è definitiva.
- Drop che spariscono dopo 45-90 s, negozio a schede con icone, braccio in prima persona senza trasparenze.
- Indicatore 3D/2D nel menu con il motivo del fallback.

## Novità v10
- **Auto** sulle mappe Ghiacciaio (2) e Deserto (4): tasto `G` (o 🚗 su touch) per salire/scendere; guidando investi i nemici. L'auto prende la skin di chi la guida e la tiene finché non la usa un altro.
- **Profilo online**: uccisioni, vittorie e punti si accumulano (non si consumano) nelle partite online e sbloccano **skin di auto e armi** (menu 🎨 Personalizza). Le regole di sblocco sono verificate dal database.
- **Menu rinnovato**: mappe a schede, profilo, accessi rapidi.

## Novità v12
- **Ospiti (guest)**: il pulsante "Gioca come ospite" entra senza email/password (login anonimo Supabase, nome `Guest_1234`). Gli ospiti possono creare/entrare nei party e fare partite veloci; le statistiche non vengono salvate. Serve abilitare *Authentication → Sign In / Providers → Allow anonymous sign-ins*. `minecraften_purge_guests()` elimina gli ospiti inattivi da 7 giorni.
- **Realismo (v15)**: l'armatura è in PBR (acciaio spazzolato per il ferro, oro lucido, diamante liscio e quasi trasparente alla luce, lamiera verniciata per le skin colorate) con riflessi ambientali; ombre morbide del sole su giocatori, edifici e alberi con qualità *Alta* (disattivate in Media/Bassa per i telefoni).
- **Skin dell'armatura** (Classica, Notte, Rosso reale, Bosco, Ghiaccio, Ombra viola): cambiano il colore della placca, mentre bordi, gemma e borchie restano del colore del minerale (grigio ferro, oro, azzurro diamante) e il numero di borchie (1-3) indica il livello. Le vedono anche gli altri giocatori. Test: `node tests/armor.js`.
- **Mira (ADS)**: tieni premuto **Z** (o tocca 🎯 su telefono) con un'arma da fuoco: zoom, dispersione ridotta a un quarto, movimento al 65%, arma centrata. Test: `node tests/aim.js`.
- **Skin del mirino** (croce, punto, cerchio, mirino verde, quadrato oro, cuore) e **puntatore laser** (rosso, verde, blu, viola, oro, arcobaleno, o spento): si scelgono in *Personalizza* e si sbloccano con uccisioni, vittorie e punti. Il laser lo vedono anche gli altri giocatori mentre mirano. Sono solo estetica, salvate nel browser.
- **Armi e auto più realistiche**: materiali PBR (colore, ruvidità, metallicità, normal map procedurale per metallo spazzolato e venature del legno) con riflessi del cielo e del sole generati dal gioco. I blocchi restano in stile voxel per tenere alte le prestazioni.
- **Fix touch**: gli stick virtuali si azzerano al cambio visuale, rotazione, blur, `pointercancel` e perdita di capture, così un tocco "perso" non blocca più il movimento; i dispositivi a puntatore grossolano che segnalano `mouse` sono trattati come touch. Test: `NODE_PATH=$(npm root -g) node tests/touch.js`.

## Novità v11
- Tasto **F rimosso**: negozio, fornace e auto si usano con il clic "usa" (sinistro di default). Auto: clic o `G` per salire/scendere (corretto anche per chi gioca online).
- **Icone pixel-art** per armi, blocchi, pozioni, lingotti e potenziamenti in negozio, hotbar e inventario.
- **Personaggi**: gambe con articolazione all'anca, due braccia che oscillano, inclinazione in corsa, respiro, contraccolpo ai colpi e animazione di caduta alla morte.
