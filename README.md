# Minecraften

Minigioco 1v1v1v1 su **isole volanti**, giocabile nel browser da **telefono, pieghevoli e PC**.
Un solo file: `index.html`, nessuna installazione.

## Come si gioca
- Quattro squadre, ognuna con un'isola e un **nucleo** da proteggere. Se il nucleo viene rotto, quella squadra non rinasce più.
- Al centro: **vulcano**, spawner di minerali (ferro, oro, diamanti), lucky block, 2 spawner di zombie e due negozi:
  - **Crafting**: Pistola primaria, Stecco Fling, Mitragliatrice, **Bazooka Lollolacustre**, **Uova Ponte** (ogni uovo costruisce un ponte), Materiale Infinito.
  - **Potenziamenti** (solo diamanti): Salute (alza anche il nucleo), Potenza, Nucleo.
- Quando il vulcano erutta, la lava uccide. Se muori (lava, nemici o vuoto) **perdi solo l'arma equipaggiata**: il resto dell'inventario resta tuo. L'arma persa cade a terra (nel vuoto va perduta).
- Modalità: 1v1v1v1, 2v2v2v2, 3v3v3v3, 4v4v4v4 (compagni e avversari sono bot).

## Controlli
| | PC | Telefono / pieghevole |
|---|---|---|
| Muovi | WASD / frecce | stick sinistro |
| Mira e spara | mouse + clic | stick destro |
| Negozio | E | 🛒 |
| Cambia arma | 1-5 o barra in basso | barra in basso |
| Inventario | I | 🎒 |
| Lancia uovo ponte | R | 🥚 |

Il gioco si adatta in tempo reale a ogni dimensione dello schermo (anche aprendo/chiudendo un pieghevole o ruotando il telefono).

## Online: account e party con gli amici
- **Registrazione e accesso** con email, password e nome giocatore (Supabase Auth).
- **Party da 1 a 4 amici**: chi crea il party riceve un codice di 5 caratteri da condividere. Gli amici entrano col codice.
- Il party forma la squadra Blu contro 3 squadre di bot. **Gli slot liberi sono riempiti dai bot**: il capo party può avviare subito, altrimenti la partita parte da sola dopo 60 secondi (5 secondi se il party è pieno).
- Se un giocatore si disconnette o esce, **un bot prende il suo posto** (e lui può rientrare finché la partita dura).
- Il capo party esegue la simulazione e invia lo stato agli altri tramite Supabase Realtime. Se il capo party chiude la partita, finisce per tutti.
- Limiti noti: nessuna predizione locale (con connessione lenta il movimento ha un po' di ritardo); il capo party deve tenere la scheda in primo piano.

### Database (Supabase)
Progetto "Game server 1" (organizzazione "T and A games"). Tutte le tabelle hanno prefisso `minecraften_` e colonna `game = 'minecraften'`: `minecraften_profiles`, `minecraften_parties`, `minecraften_party_members`. Schema, funzioni e policy: [`supabase/minecraften.sql`](supabase/minecraften.sql). La chiave in `config.js` è la chiave pubblica "anon", pensata per il browser; la sicurezza è nelle policy RLS.

## Pubblicare su GitHub Pages
Il workflow `.github/workflows/pages.yml` pubblica il sito a ogni push su `main`.
In Settings → Pages scegli **Source: GitHub Actions**.

## Licenza
Questo progetto è dedicato al pubblico dominio con **[CC0 1.0 Universal](LICENSE)**: puoi copiarlo, modificarlo e usarlo anche a fini commerciali, senza chiedere permesso.
Il nome "Minecraften" non è collegato a Minecraft, Mojang Studios o Microsoft.
Gioco indipendente, non affiliato a Mojang Studios, Microsoft o Minecraft.
