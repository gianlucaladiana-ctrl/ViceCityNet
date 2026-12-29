import { Room } from '../types/escape';

export interface StudySheetItem {
  term: string;
  summary: string;
  detail: string;
}

export const DEFAULT_CONFIG = {
  title: 'VICE CITY NET VI',
  subtitle: 'La Città delle Reti · Escape Room',
  penaltySeconds: 30,
  allowStudySheet: true,
};

export const DEFAULT_ROOMS: Room[] = [
  {
    id: 'room-01-citta',
    title: 'La Città delle Reti',
    location: 'Belvedere Vice City',
    topic: 'Introduzione alle reti',
    intro:
      'Internet è una gigantesca metropoli: ogni quartiere, strada e abitante corrisponde a un elemento di rete. Completa i primi tre controlli per accedere allo svincolo.',
    imageKey: 'city_highway',
    challenges: [
      {
        id: 'r01-c1',
        label: 'LAN vs WAN',
        type: 'choice',
        question:
          'Che differenza c’è tra una rete LAN (Local Area Network) e una WAN (Wide Area Network)?',
        options: [
          'Una LAN collega dispositivi vicini (casa, scuola, ufficio); una WAN collega reti locali distanti su scala geografica, come internet.',
          'Una LAN utilizza esclusivamente collegamenti senza fili (Wi-Fi) e indirizzi IP pubblici, mentre una WAN funziona solo tramite cavi in fibra ottica dedicati a un singolo edificio.',
          'Una LAN è generalmente una rete ad anello riservata ai server cloud e i dispositivi vicini, mentre una WAN è una rete punto-punto usata soltanto per collegare dispositivi a internet.',
          'Una LAN indica una rete domestica e opera solo al livello fisico del modello OSI, mentre una WAN una rete geografica che non include sottoreti private.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'Pensa alle parole inglesi Local (locale, un singolo edificio) e Wide (ampia, geografica).',
        explanation:
          'Una LAN copre un ambiente ristretto (casa, laboratorio scolastico, ufficio); una WAN collega tra loro reti locali molto distanti, fino a formare Internet.',
        x: 42,
        y: 38,
      },
      {
        id: 'r01-c2',
        label: 'Doppia identità',
        type: 'choice',
        question:
          'Ogni dispositivo collegato in rete possiede sempre due identità distinte. Quali sono?',
        options: [
          'Un indirizzo HTTP e un codice FTP.',
          'Un indirizzo IP (logico, assegnato) e un MAC address (fisico, scritto nell’hardware).',
          'Un nome Wi-Fi (SSID) e il modello del monitor.',
          'Una subnet mask privata e una password SMTP.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'Una indica dove si trova il dispositivo nella rete, l’altra è la carta d’identità fisica della scheda di rete.',
        explanation:
          'L’indirizzo IP è logico e indica la posizione nella rete; il MAC address è fisico, impresso in fabbrica nella scheda di rete.',
        x: 28,
        y: 66,
      },
      {
        id: 'r01-c3',
        label: 'Metafora urbana',
        type: 'choice',
        question:
          'Nella metafora de “La Città delle Reti”, a cosa corrispondono dispositivi, strade e regole di circolazione?',
        options: [
          'Dispositivi = semafori, protocolli = automobili, cavi = abitanti.',
          'Solo il modem rappresenta l’intera città, senza altri elementi.',
          'I protocolli sono i cavi in fibra ottica sotterranei.',
          'Dispositivi = abitanti/edifici, infrastruttura (cavi e apparati) = strade e svincoli, protocolli = regole condivise.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Un protocollo di rete stabilisce come comunicare senza scontri, proprio come il codice della strada.',
        explanation:
          'Come una metropoli vive grazie ad abitanti, vie di collegamento e codice stradale, Internet funziona con dispositivi, apparati di trasmissione e protocolli.',
        x: 78,
        y: 56,
      },
    ],
  },
  {
    id: 'room-02-router',
    title: 'Router: Lo Svincolo Stradale',
    location: 'Svincolo Autostradale Leonida',
    topic: 'Instradamento (Routing)',
    intro:
      'Dalla terrazza sullo svincolo osservi le corsie che collegano quartieri diversi della città. Risolvi le prove per smistare correttamente il traffico verso la rete giusta.',
    imageKey: 'duo_highway_overpass',
    challenges: [
      {
        id: 'r02-c1',
        label: 'Svincolo stradale',
        type: 'text',
        question:
          'Come si chiama il dispositivo paragonato allo “svincolo stradale tra quartieri” (o al postino di condominio) che collega reti diverse ed esegue il routing?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['router', 'il router'],
        hint: 'Deriva dall’inglese “route” (percorso, strada) e gestisce anche la rete domestica.',
        explanation:
          'Il router collega reti diverse (es. la LAN domestica verso Internet), legge l’indirizzo IP di destinazione e sceglie il percorso migliore.',
        x: 28,
        y: 62,
      },
      {
        id: 'r02-c2',
        label: 'Mappa percorsi',
        type: 'choice',
        question: 'Cosa fa esattamente il router quando riceve un pacchetto destinato a un’altra rete?',
        options: [
          'Invia una copia identica del pacchetto a tutti i computer del mondo.',
          'Legge l’indirizzo IP di destinazione e sceglie il percorso migliore per instradarlo.',
          'Trasforma le immagini in testo semplice per risparmiare elettricità.',
          'Cancella l’indirizzo IP e usa soltanto la password del Wi-Fi.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'La sua funzione principale si chiama instradamento (routing).',
        explanation:
          'Il router esamina l’indirizzo IP di destinazione di ciascun pacchetto e consulta le proprie tabelle per scegliere la strada migliore.',
        x: 52,
        y: 52,
      },
      {
        id: 'r02-c3',
        label: 'Livello del router',
        type: 'choice',
        question: 'A quale livello del modello ISO/OSI opera principalmente il router?',
        options: [
          'Livello 1 — Fisico (soltanto impulsi elettrici sul cavo).',
          'Livello 2 — Collegamento Dati (solo indirizzi MAC nella stessa LAN).',
          'Livello 7 — Applicazione (interfaccia grafica del browser).',
          'Livello 3 — Rete (indirizzamento logico IP e instradamento).',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'È lo stesso livello del protocollo IP.',
        explanation:
          'Poiché lavora con gli indirizzi IP per instradare i pacchetti tra reti diverse, il router opera al Livello 3 (Rete) del modello ISO/OSI.',
        x: 84,
        y: 62,
      },
    ],
  },
  {
    id: 'room-03-switch',
    title: 'Switch: Il Centralinista',
    location: 'Centrale Cablaggio Ocean',
    topic: 'Smistamento locale (LAN)',
    intro:
      'Decine di cavi patch convergono negli armadi rack. Verifica il funzionamento dello switch per mantenere pulito il traffico interno alla LAN.',
    imageKey: 'server_datacenter',
    challenges: [
      {
        id: 'r03-c1',
        label: 'Rack commutazione',
        type: 'choice',
        question:
          'Qual è la funzione principale dello switch (paragonato al “centralinista del condominio” o al “vigile urbano locale”)?',
        options: [
          'Fornire l’indirizzo IP pubblico globale al posto del provider Internet.',
          'Convertire il segnale ottico della fibra esterna in segnale radio 5G.',
          'Collegare più dispositivi nella stessa LAN e consegnare i dati esclusivamente al destinatario corretto.',
          'Collegare tra loro continenti diversi senza utilizzare cavi.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'A differenza del router, lavora all’interno della stessa rete locale.',
        explanation:
          'Lo switch collega computer, stampanti e altri nodi nella stessa LAN e inoltra i pacchetti solo alla porta del destinatario corretto.',
        x: 66,
        y: 46,
      },
      {
        id: 'r03-c2',
        label: 'Switch vs Hub',
        type: 'choice',
        question: 'Perché lo switch è molto più efficiente dei vecchi hub?',
        options: [
          'Non invia i dati a tutti: legge gli indirizzi e usa la commutazione di pacchetto per raggiungere solo la porta giusta.',
          'Non ha bisogno di alimentazione elettrica né di porte Ethernet.',
          'Assegna indirizzi IPv6 pubblici a ogni stampante collegata.',
          'Blocca automaticamente tutti i siti web tranne la posta elettronica.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'I vecchi hub ripetevano il segnale indistintamente verso ogni dispositivo connesso.',
        explanation:
          'Gli hub replicavano ogni frame su tutte le porte creando traffico inutile; lo switch legge gli indirizzi (MAC) e consegna solo al nodo corretto.',
        x: 86,
        y: 54,
      },
      {
        id: 'r03-c3',
        label: 'Livello OSI switch',
        type: 'text',
        question:
          'Indica il numero del livello del modello ISO/OSI (Collegamento Dati) in cui opera lo switch.',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['2', 'livello 2', 'secondo', '2 osi'],
        hint: 'È il livello subito sotto al Livello 3 (Rete) del router.',
        explanation:
          'Lo switch opera al Livello 2 (Collegamento Dati) del modello ISO/OSI, basandosi sugli indirizzi fisici MAC delle schede di rete.',
        x: 39,
        y: 54,
      },
    ],
  },
  {
    id: 'room-04-gateway-modem',
    title: 'Gateway e Modem',
    location: 'Torre Fibra Costiera',
    topic: 'Uscita verso Internet e linea',
    intro:
      'Nella torre vetrata sulla baia corre la dorsale esterna. Distingui il ruolo del gateway da quello del modem per aprire il varco verso il quartiere residenziale.',
    imageKey: 'duo_fiber_tower',
    challenges: [
      {
        id: 'r04-c1',
        label: 'Portone del palazzo',
        type: 'text',
        question:
          'Quale dispositivo rappresenta il “portone del palazzo”, cioè la porta d’uscita e di controllo tra la LAN e la WAN (reti esterne)?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['gateway', 'il gateway', 'default gateway'],
        hint: 'In inglese significa letteralmente “cancello / varco di passaggio”.',
        explanation:
          'Il gateway è il ponte tra due reti diverse (da LAN a WAN): funge da porta d’uscita e controllo verso le destinazioni esterne.',
        x: 16,
        y: 54,
      },
      {
        id: 'r04-c2',
        label: 'Senza gateway',
        type: 'choice',
        question:
          'Cosa succede in un laboratorio scolastico se lo switch funziona, ma manca o è configurato male il gateway?',
        options: [
          'I monitor dei computer non si accendono più.',
          'Si naviga su Internet normalmente ma non si possono aprire documenti locali.',
          'Ogni scheda di rete cambia automaticamente il proprio MAC di fabbrica.',
          'Si possono condividere file nella rete locale (LAN), ma si resta isolati da Internet.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Puoi ancora bussare ai vicini sullo stesso piano, ma il portone verso la strada è chiuso.',
        explanation:
          'Senza gateway la comunicazione interna alla LAN resta possibile tramite lo switch, ma nessun pacchetto riesce a uscire verso reti esterne.',
        x: 59,
        y: 54,
      },
      {
        id: 'r04-c3',
        label: 'Traduttore simultaneo',
        type: 'choice',
        question:
          'Perché il modem viene descritto come il “traduttore simultaneo” della connessione domestica?',
        options: [
          'Traduce in italiano le pagine web scritte in inglese.',
          'Si collega fisicamente alla linea dell’operatore (cavo/fibra) e traduce il segnale esterno in segnale digitale e viceversa.',
          'Rimpiazza completamente il protocollo HTTP e il browser.',
          'Stampa automaticamente i file inviati dagli smartphone.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'Modem nasce da modulatore-demodulatore: trasforma i segnali tra due formati.',
        explanation:
          'Il modem interfaccia la rete locale con l’infrastruttura fisica dell’operatore (rame/fibra), convertendo il segnale esterno in digitale e viceversa. Oggi router, modem e gateway sono spesso integrati in un unico apparecchio.',
        x: 84,
        y: 64,
      },
    ],
  },
  {
    id: 'room-05-ip-casa',
    title: 'Indirizzo IP: L’Indirizzo di Casa',
    location: 'Cortile Lido Apartments',
    topic: 'Struttura dell’indirizzo IPv4',
    intro:
      'Ogni edificio ha un recapito logico preciso. Analizza la struttura dell’indirizzo IPv4 per distinguere quartiere (rete) e appartamento (host).',
    imageKey: 'palms_apartments',
    challenges: [
      {
        id: 'r05-c1',
        label: 'Quattro blocchi',
        type: 'choice',
        question: 'Com’è strutturato un indirizzo IPv4 valido come 192.168.1.13?',
        options: [
          '6 coppie di cifre esadecimali separate da due punti.',
          '3 numeri compresi tra 1 e 999 separati da trattini.',
          '4 blocchi di numeri decimali compresi tra 0 e 255, separati da 3 punti.',
          '8 parole inglesi assegnate dal costruttore del monitor.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'Ogni blocco rappresenta 8 bit (un byte), quindi 256 valori possibili: da 0 a 255.',
        explanation:
          'Un indirizzo IPv4 è formato da 4 ottetti (blocchi) decimali compresi fra 0 e 255, separati da 3 punti. Per esempio 192.168.1.300 non è valido.',
        x: 56,
        y: 26,
      },
      {
        id: 'r05-c2',
        label: 'Rete vs Host',
        type: 'choice',
        question:
          'Nell’indirizzo 192.168.1.13 (in una tipica rete domestica), cosa indicano i primi blocchi rispetto alla parte finale (.13)?',
        options: [
          'I primi blocchi identificano la rete (quartiere/palazzo); la parte finale identifica il singolo terminale (host / appartamento).',
          'I primi blocchi indicano la marca del PC; l’ultimo indica la velocità in Mbps.',
          'L’ultimo numero indica la nazione e il primo il browser utilizzato.',
          'Tutti e quattro i blocchi servono solo per la password Wi-Fi.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'Confrontalo con un indirizzo postale: prima la via e il civico, poi il numero dell’interno.',
        explanation:
          'L’indirizzo IP ha struttura gerarchica: i primi blocchi individuano la rete di appartenenza, mentre la parte finale identifica lo specifico host.',
        x: 65,
        y: 62,
      },
      {
        id: 'r05-c3',
        label: 'Intervalli privati',
        type: 'choice',
        question: 'Quale dei seguenti indirizzi NON rientra negli intervalli riservati agli IP privati?',
        options: [
          '192.168.1.45',
          '10.0.12.5',
          '172.16.4.20',
          '8.8.8.8',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Gli intervalli privati riservati iniziano con 10.x.x.x, 172.16–31.x.x e 192.168.x.x.',
        explanation:
          'Gli intervalli IP privati sono 10.0.0.0–10.255.255.255, 172.16.0.0–172.31.255.255 e 192.168.0.0–192.168.255.255. 8.8.8.8 è un IP pubblico.',
        x: 22,
        y: 58,
      },
    ],
  },
  {
    id: 'room-06-pubblico-privato',
    title: 'IP Pubblico vs Privato',
    location: 'Androne & Casellario Postale',
    topic: 'Visibilità globale e locale',
    intro:
      'Sulla strada compare l’indirizzo visibile dall’esterno; nell’androne ci sono le caselle dei singoli interni. Verifica chi assegna e chi vede ciascun IP.',
    imageKey: 'duo_apt_vestibule',
    challenges: [
      {
        id: 'r06-c1',
        label: 'Ingresso su strada',
        type: 'choice',
        question: 'Chi fornisce l’indirizzo IP pubblico di una casa, di una scuola o di un’azienda?',
        options: [
          'Lo switch del laboratorio di informatica.',
          'Il provider Internet (ISP / gestore), che lo assegna al modem/router.',
          'Il sistema operativo dello smartphone al momento dell’acquisto.',
          'La stampante Wi-Fi collegata alla scrivania.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'È l’indirizzo ufficiale dell’intero edificio, univoco e visibile da tutta Internet.',
        explanation:
          'L’IP pubblico è assegnato dall’ISP (Internet Service Provider) al modem/router e identifica univocamente la connessione su scala globale.',
        x: 21,
        y: 56,
      },
      {
        id: 'r06-c2',
        label: 'Casellario interno',
        type: 'choice',
        question: 'A cosa corrisponde l’IP privato nella metafora del condominio?',
        options: [
          'Al codice postale di un’intera nazione europea.',
          'Al nome della strada principale visibile sulle mappe satellitari.',
          'Al numero di serie stampato sulla scheda madre in fabbrica.',
          'Al numero dell’appartamento interno: è assegnato dal router locale ed è valido solo nella LAN.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Due palazzi diversi possono avere entrambi un “interno 13” senza creare conflitti.',
        explanation:
          'L’IP privato identifica il singolo dispositivo dentro la LAN (PC, smartphone, Smart TV) ed è assegnato dal router locale. Non è raggiungibile direttamente da Internet.',
        x: 80,
        y: 50,
      },
      {
        id: 'r06-c3',
        label: 'Accesso dall’esterno',
        type: 'choice',
        question:
          'Due studenti in due case diverse scoprono che entrambi i loro PC hanno l’IP 192.168.1.10. È un errore?',
        options: [
          'Sì: Internet si bloccherà immediatamente per entrambi.',
          'Sì: uno dei due sta usando illegalmente il computer dell’altro.',
          'No: 192.168.1.10 è un IP privato, quindi è locale e può essere riutilizzato in LAN diverse senza conflitti.',
          'No, ma solo se i due PC sono dello stesso colore e marca.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'Un IP privato non è visibile direttamente dall’esterno della propria rete locale.',
        explanation:
          'Gli indirizzi privati hanno validità esclusivamente locale: ogni casa o scuola può usare gli stessi indirizzi 192.168.x.x grazie al proprio IP pubblico distinto.',
        x: 56,
        y: 52,
      },
    ],
  },
  {
    id: 'room-07-dinamico-statico',
    title: 'IP Dinamico vs Statico',
    location: 'Grand Hotel Vice',
    topic: 'Assegnazione nel tempo',
    intro:
      'In un grande albergo alcuni ospiti cambiano stanza a ogni soggiorno, mentre altri mantengono sempre la stessa suite. Scegli la strategia giusta per ogni dispositivo.',
    imageKey: 'hotel_lobby',
    challenges: [
      {
        id: 'r07-c1',
        label: 'Camera per una notte',
        type: 'choice',
        question:
          'Nella metafora dell’albergo, l’IP dinamico è come una “camera assegnata per una sola notte”. Per quali dispositivi è ideale?',
        options: [
          'Smartphone, tablet e laptop che si connettono e si disconnettono spesso.',
          'Server aziendali che devono restare sempre raggiungibili allo stesso indirizzo.',
          'Stampanti di rete condivise da un intero ufficio.',
          'Telecamere di sicurezza fisse dell’edificio.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'Questi dispositivi non devono offrire servizi fissi agli altri utenti della rete.',
        explanation:
          'L’IP dinamico cambia nel tempo o a ogni connessione, permettendo di riutilizzare e ottimizzare gli indirizzi limitati: è perfetto per smartphone, tablet e portatili.',
        x: 22,
        y: 56,
      },
      {
        id: 'r07-c2',
        label: 'Suite riservata',
        type: 'text',
        question:
          'Che tipo di IP conviene assegnare a un server, a una stampante di rete o a una telecamera di sicurezza per garantirne la rintracciabilità costante?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['statico', 'ip statico', 'fisso', 'ip fisso'],
        hint: 'Resta sempre identico nel tempo ed evita continue riconfigurazioni.',
        explanation:
          'L’IP statico (come una camera permanentemente riservata allo stesso cliente) non cambia mai ed è fondamentale per server, stampanti Wi-Fi e telecamere di sicurezza.',
        x: 60,
        y: 44,
      },
      {
        id: 'r07-c3',
        label: 'Vantaggio dinamico',
        type: 'choice',
        question: 'Qual è il principale motivo per cui i provider e i router usano l’IP dinamico?',
        options: [
          'Rendere la scheda di rete fisicamente più veloce in megahertz.',
          'Eliminare la necessità di avere una subnet mask.',
          'Ottimizzare lo spazio di indirizzi limitati riassegnandoli solo ai dispositivi realmente connessi.',
          'Impedire ai browser di aprire pagine web HTTPS.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'Non tutti gli ospiti dormono in albergo contemporaneamente.',
        explanation:
          'Con l’assegnazione dinamica gli indirizzi liberati da chi si disconnette vengono riassegnati ad altri dispositivi, ottimizzando le risorse disponibili.',
        x: 84,
        y: 52,
      },
    ],
  },
  {
    id: 'room-08-subnet',
    title: 'Subnet Mask e Calcolo /24',
    location: 'Ingresso Palm Grove',
    topic: 'Confini della rete e sottoreti',
    intro:
      'Il citofono digitale in ottone separa l’edificio dagli appartamenti interni. Decifra la subnet mask 255.255.255.0 (/24) per sbloccare il cancello.',
    imageKey: 'duo_intercom_gate',
    challenges: [
      {
        id: 'r08-c1',
        label: 'Citofono principale',
        type: 'choice',
        question: 'A cosa serve la subnet mask (paragonata al “citofono principale” del condominio)?',
        options: [
          'Nasconde lo schermo del computer agli altri studenti in aula.',
          'Stabilisce il confine tra rete locale e resto del mondo, indicando quali bit dell’IP identificano la rete e quali l’host.',
          'Sostituisce la password di accesso alla casella e-mail.',
          'Misura la lunghezza in metri dei cavi Ethernet collegati.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'Permette anche di suddividere una rete grande in più sottoreti.',
        explanation:
          'La subnet mask separa la parte di rete dalla parte host di un indirizzo IP, definendo quali dispositivi possono comunicare direttamente nella stessa LAN.',
        x: 56,
        y: 52,
      },
      {
        id: 'r08-c2',
        label: 'Calcolo /24',
        type: 'text',
        question:
          'Con notazione /24 (maschera 255.255.255.0), restano 8 bit per gli host (2⁸ = 256 indirizzi totali). Quanti sono gli indirizzi realmente UTILIZZABILI per i dispositivi?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['254', '254 indirizzi', '254 host'],
        hint: 'Da 256 devi sottrarre 2 indirizzi speciali: il primo (.0) e l’ultimo (.255).',
        explanation:
          'In una rete /24 si hanno 2⁸ = 256 indirizzi totali, ma 2 sono riservati (.0 per la rete e .255 per il broadcast): restano 254 host utilizzabili (da .1 a .254).',
        x: 28,
        y: 58,
      },
      {
        id: 'r08-c3',
        label: 'Indirizzi riservati',
        type: 'text',
        question:
          'Nella rete 192.168.1.0/24, l’indirizzo .0 identifica la rete. Come si chiama l’indirizzo speciale .255 usato per inviare un messaggio a tutti i dispositivi della sottorete?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['broadcast', 'indirizzo broadcast', 'indirizzo di broadcast'],
        hint: 'È lo stesso termine inglese usato in radio e TV per trasmettere “a tutti”.',
        explanation:
          'L’ultimo indirizzo della sottorete (.255 in una /24) è riservato al broadcast, per cui non può essere assegnato a un singolo computer.',
        x: 78,
        y: 52,
      },
    ],
  },
  {
    id: 'room-09-ipv4-ipv6',
    title: 'Evoluzione: IPv4 vs IPv6',
    location: 'Autosilo Panoramico Skyline',
    topic: 'Spazio di indirizzamento',
    intro:
      'La vecchia rubrica telefonica è piena. Davanti a te si apre un autosilo sconfinato affacciato sulla baia: confronta IPv4 e IPv6 per superare il livello.',
    imageKey: 'skyline_garage',
    challenges: [
      {
        id: 'r09-c1',
        label: 'Vecchia rubrica IPv4',
        type: 'choice',
        question:
          'Perché IPv4 viene paragonato a una “vecchia rubrica telefonica esaurita”?',
        options: [
          'Funziona soltanto su telefoni fissi a disco.',
          'Permette di collegare al massimo 256 computer in tutto il pianeta.',
          'Richiede di scrivere ogni indirizzo a mano su carta.',
          'Usa indirizzi a 32 bit in notazione decimale: circa 4,3 miliardi di indirizzi, ormai insufficienti per tutti i dispositivi connessi.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Calcola quante combinazioni offre un codice da 32 bit: 2³² ≈ 4,3 miliardi.',
        explanation:
          'IPv4 utilizza 32 bit (notazione decimale separata da punti, es. 192.168.0.1) e offre circa 4,3 miliardi di indirizzi, ormai esauriti con smartphone e IoT.',
        x: 50,
        y: 62,
      },
      {
        id: 'r09-c2',
        label: 'Bit di IPv6',
        type: 'text',
        question:
          'Quanti bit utilizza un indirizzo IPv6 (notazione esadecimale separata da due punti, capace di circa 340 undecilioni di indirizzi)?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['128', '128 bit'],
        hint: 'È esattamente quattro volte la lunghezza di un indirizzo IPv4 (32 × 4).',
        explanation:
          'IPv6 è un protocollo di Livello 3 a 128 bit (es. 2001:0db8:85a3::7334): come un parcheggio dalle dimensioni sconfinate, offre circa 340 undecilioni di indirizzi.',
        x: 78,
        y: 54,
      },
      {
        id: 'r09-c3',
        label: 'Oltre lo spazio',
        type: 'choice',
        question:
          'Oltre a uno spazio di indirizzi praticamente illimitato, quali vantaggi introduce IPv6?',
        options: [
          'Abolizione completa dei router e dei cavi in fibra ottica.',
          'Autoconfigurazione e maggiore sicurezza.',
          'Eliminazione di tutte le password sui siti web.',
          'Compatibilità soltanto con computer privi di scheda di rete.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'È stato progettato fin dall’inizio per l’espansione moderna di Internet.',
        explanation:
          'IPv6 introduce, oltre ai 128 bit in formato esadecimale, meccanismi di autoconfigurazione più semplici e maggiore sicurezza nativa.',
        x: 44,
        y: 36,
      },
    ],
  },
  {
    id: 'room-10-mac',
    title: 'MAC Address e Randomization',
    location: 'Varco Sicurezza Bayfront',
    topic: 'Identità fisica e privacy Wi-Fi',
    intro:
      'Alla sbarra del parcheggio lo scanner legge la carta d’identità fisica dello smartphone. Ma attenzione alla privacy sulle reti Wi-Fi pubbliche!',
    imageKey: 'duo_security_booth',
    challenges: [
      {
        id: 'r10-c1',
        label: 'Scanner badge',
        type: 'text',
        question:
          'Da quanti bit è formato un MAC address (6 gruppi di 2 cifre esadecimali, es. 00:1A:2B:3C:4D:5E)?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['48', '48 bit'],
        hint: 'Ogni cifra esadecimale vale 4 bit, e ci sono 12 cifre in totale (12 × 4).',
        explanation:
          'Il MAC address (Media Access Control) è un codice di 48 bit associato in fabbrica a ogni scheda di rete (Livello 2 OSI), scritto in 6 coppie esadecimali.',
        x: 70,
        y: 55,
      },
      {
        id: 'r10-c2',
        label: 'Sbarra d’accesso',
        type: 'choice',
        question:
          'Una persona può cambiare casa (IP), ma la sua carta d’identità (MAC) resta la stessa. In cosa differiscono IP e MAC nella comunicazione?',
        options: [
          'Il MAC cambia ogni volta che cambi sito web; l’IP è inciso in fabbrica.',
          'Due schede di rete dello stesso modello hanno sempre lo stesso MAC.',
          'L’IP è logico e trova la via generale tra le reti; il MAC è fisico e individua l’hardware esatto dentro la LAN (es. una specifica stampante).',
          'L’IP funziona al Livello 2 e il MAC al Livello 7.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'L’IP dice DOVE si trova il dispositivo; il MAC dice QUALE hardware è.',
        explanation:
          'Due schede di rete diverse hanno sempre due MAC di fabbrica diversi. L’IP instrada il traffico fino alla rete di destinazione; il MAC individua il dispositivo fisico preciso nella LAN.',
        x: 87,
        y: 48,
      },
      {
        id: 'r10-c3',
        label: 'MAC Randomization',
        type: 'choice',
        question:
          'A cosa serve la funzione “MAC Randomization” usata da smartphone e PC moderni (iOS, Android, Windows) sulle reti Wi-Fi pubbliche?',
        options: [
          'Genera MAC address casuali e temporanei per evitare il tracciamento dell’utente, nascondendo al router il MAC originale di fabbrica.',
          'Raddoppia la durata della batteria spegnendo la scheda Wi-Fi.',
          'Trasforma automaticamente un indirizzo IP privato in IP pubblico.',
          'Condivide il MAC originale con tutti i dispositivi nelle vicinanze.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'Il router gestisce comunque la connessione, ma usa un’identità mascherata per proteggere la privacy.',
        explanation:
          'Con la MAC Randomization il sistema operativo crea un indirizzo MAC casuale e temporaneo per ogni rete Wi-Fi pubblica, impedendo che i movimenti del dispositivo vengano tracciati tramite il MAC di fabbrica.',
        x: 28,
        y: 62,
      },
    ],
  },
  {
    id: 'room-11-dhcp',
    title: 'Protocollo DHCP',
    location: 'Postazione Motel Ocean Drive',
    topic: 'Configurazione automatica nella LAN',
    intro:
      'Quando colleghi un PC o una stampante alla rete non devi compilare moduli a mano: il DHCP, come il receptionist di un albergo, consegna automaticamente il pacchetto chiavi.',
    imageKey: 'addressing',
    challenges: [
      {
        id: 'r11-c1',
        label: 'Il receptionist',
        type: 'choice',
        question: 'Cosa significa l’acronimo DHCP e quale compito svolge nel router?',
        options: [
          'Direct Hardware Cable Protection: protegge i cavi elettrici dagli sbalzi di tensione.',
          'Digital Home Camera Portal: registra i video delle telecamere su Internet.',
          'Domain Host Compression Process: comprime i file prima del download.',
          'Dynamic Host Configuration Protocol: assegna automaticamente la configurazione di rete ai dispositivi che si connettono, evitando conflitti IP.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Evita di dover digitare manualmente i parametri IP su ogni smartphone che entra in casa.',
        explanation:
          'Il protocollo DHCP (Dynamic Host Configuration Protocol), integrato nel router, automatizza la configurazione di rete ed evita che due dispositivi ricevano lo stesso IP.',
        x: 56,
        y: 64,
      },
      {
        id: 'r11-c2',
        label: 'Pacchetto chiavi',
        type: 'choice',
        question:
          'Quali sono i 3 elementi del “pacchetto chiavi” che il DHCP consegna automaticamente a ogni dispositivo connesso?',
        options: [
          'MAC address di fabbrica, password dell’e-mail e nome del browser.',
          'Indirizzo IP privato, Subnet Mask e Gateway (router d’uscita).',
          'Indirizzo IP pubblico, velocità della fibra e protocollo SMTP.',
          'Numero di serie del monitor, cavo Ethernet e licenza software.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'Camera temporanea + dimensione del piano/rete + porta d’uscita verso l’esterno.',
        explanation:
          'Quando ti connetti a una LAN, il DHCP fornisce IP privato (camera), Subnet Mask (confine della rete) e Gateway (porta d’uscita verso Internet).',
        x: 39,
        y: 58,
      },
      {
        id: 'r11-c3',
        label: 'Prompt Windows',
        type: 'text',
        question:
          'Quale comando del prompt di Windows mostra non solo IP, subnet mask e gateway, ma ANCHE il MAC address e l’indirizzo del server DHCP?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['ipconfig /all', 'ipconfig/all'],
        hint: 'Aggiungi l’opzione “/all” al comando base ipconfig.',
        explanation:
          'Su Windows `ipconfig` mostra IP, subnet mask e gateway; `ipconfig /all` mostra anche MAC address e server DHCP. Su Linux/macOS si usano `ip a` o `ifconfig`.',
        x: 20,
        y: 56,
      },
    ],
  },
  {
    id: 'room-12-nat',
    title: 'Sistema NAT e DHCP vs NAT',
    location: 'Portineria Starlight',
    topic: 'Traduzione indirizzi e confine LAN/Internet',
    intro:
      'Cento ospiti vivono nell’edificio, ma all’esterno esiste un solo recapito ufficiale. Il portiere gestisce pacchi in uscita e in entrata: non confonderlo con il receptionist!',
    imageKey: 'duo_concierge_desk',
    challenges: [
      {
        id: 'r12-c1',
        label: 'Il portiere',
        type: 'text',
        question:
          'Qual è l’acronimo di Network Address Translation, il sistema paragonato al “portiere del condominio” che permette a decine di dispositivi interni di navigare con un unico IP pubblico?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['nat', 'il nat'],
        hint: 'Tre lettere: N… A… T…',
        explanation:
          'Il NAT (Network Address Translation) traduce gli IP privati della LAN nell’unico IP pubblico del router, nascondendo la rete interna e riducendo drasticamente il consumo di IPv4.',
        x: 88,
        y: 48,
      },
      {
        id: 'r12-c2',
        label: 'Uscita ed entrata',
        type: 'choice',
        question: 'Come opera il NAT quando un PC della LAN apre un sito web e riceve la risposta?',
        options: [
          'In uscita invia la risposta a tutti i computer del condominio.',
          'Spegne gli altri 99 dispositivi finché il primo non chiude il browser.',
          'In uscita maschera l’IP privato dietro l’unico IP pubblico; in entrata riconosce chi aveva inviato la richiesta e smista la risposta all’IP privato corretto.',
          'Sostituisce l’IP pubblico con l’indirizzo MAC del server remoto.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'Il portiere annota chi ha spedito ciascuna lettera per consegnare la risposta alla persona giusta.',
        explanation:
          'Il NAT tiene traccia delle richieste uscenti mascherate con l’IP pubblico del router, così da recapitare ogni risposta in ingresso al dispositivo interno corretto.',
        x: 54,
        y: 60,
      },
      {
        id: 'r12-c3',
        label: 'DHCP vs NAT',
        type: 'choice',
        question: 'Qual è la distinzione critica tra DHCP e NAT?',
        options: [
          'Il DHCP ASSEGNA gli indirizzi e opera solo dentro la LAN; il NAT TRADUCE gli indirizzi e opera sul confine tra LAN e Internet.',
          'Il DHCP traduce gli indirizzi verso Internet; il NAT assegna gli indirizzi ai PC.',
          'Il DHCP serve solo per IPv6 e il NAT solo per le stampanti USB.',
          'Entrambi fanno esattamente la stessa cosa sul server remoto.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'Ricorda i due verbi chiave: ASSEGNA (interno) contro TRADUCE (confine).',
        explanation:
          'Non vanno mai confusi: DHCP = receptionist che ASSEGNA IP/mask/gateway dentro la LAN; NAT = portiere che TRADUCE IP privati ↔ IP pubblico sul confine tra LAN e Internet.',
        x: 26,
        y: 54,
      },
    ],
  },
  {
    id: 'room-13-paradigmi',
    title: 'Client-Server e Peer-to-Peer',
    location: 'Studio Vice Bay',
    topic: 'Paradigmi di comunicazione',
    intro:
      'In questo studio convivono una torre server centrale e un tavolo ottagonale di postazioni alla pari. Analizza pregi, difetti e ruoli di entrambi i modelli.',
    imageKey: 'paradigms',
    challenges: [
      {
        id: 'r13-c1',
        label: 'Modello Client-Server',
        type: 'choice',
        question: 'Nel paradigma Client-Server, come sono distribuiti i ruoli e chi avvia la comunicazione?',
        options: [
          'Tutti i nodi sono identici e non esiste alcuna distinzione di ruolo.',
          'Ruoli gerarchici distinti: la comunicazione è sempre avviata dal Client (richiesta) e il Server eroga il servizio (risposta).',
          'Il Server chiama casualmente i Client anche quando sono spenti.',
          'Si usa soltanto per BitTorrent e criptovalute.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'Pensa all’architettura web standard quando digiti un indirizzo nel browser.',
        explanation:
          'Nel modello Client-Server il Client invia la richiesta e il Server risponde fornendo la risorsa (es. una pagina web). Il punto di forza è la gestione centralizzata.',
        x: 28,
        y: 58,
      },
      {
        id: 'r13-c2',
        label: 'Punto debole Server',
        type: 'choice',
        question: 'Cosa significa che, nel modello Client-Server, il server è il “single point of failure”?',
        options: [
          'Può collegare al massimo un solo computer alla volta.',
          'Usa sempre e soltanto un unico cavo di rete in rame.',
          'Non può mai ricevere aggiornamenti di sicurezza.',
          'Se il server si blocca per un guasto o per traffico troppo elevato, l’intero servizio/rete crolla.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: '“Single point of failure” significa letteralmente “singolo punto di fallimento”.',
        explanation:
          'Concentrare tutto su un server facilita la gestione centralizzata, ma espone l’architettura a un singolo punto di guasto: se cade il server, il servizio si ferma.',
        x: 52,
        y: 48,
      },
      {
        id: 'r13-c3',
        label: 'Rete Peer-to-Peer',
        type: 'choice',
        question: 'Quale coppia descrive correttamente esempi e punto debole del modello Peer-to-Peer (P2P)?',
        options: [
          'Esempi: architettura web standard. Punto debole: singolo server centrale.',
          'Esempi: stampante USB. Punto debole: richiede un IP pubblico per ogni tasto.',
          'Esempi: file sharing (BitTorrent), criptovalute, blockchain. Punto debole: difficile gestire gli aggiornamenti in modo uniforme.',
          'Esempi: DHCP domestico. Punto debole: funziona solo di notte.',
        ],
        correctIndex: 2,
        acceptedAnswers: [],
        hint: 'Nel P2P ogni nodo (peer) è uguale agli altri: nessuno comanda al centro.',
        explanation:
          'Nel P2P i ruoli sono paritetici (ogni nodo può chiedere e rispondere), quindi non c’è un single point of failure, ma coordinare aggiornamenti uniformi è più complesso.',
        x: 76,
        y: 58,
      },
    ],
  },
  {
    id: 'room-14-finale',
    title: 'Protocolli, ISO/OSI e TCP/IP',
    location: 'Attico Panoramico Starlight',
    topic: 'Modelli a livelli e fuga finale',
    intro:
      'L’auto classica ti aspetta oltre il varco in vetro. Supera gli ultimi quattro controlli su modelli a livelli, TCP/UDP e protocolli applicativi per completare la fuga da VICE CITY NET VI.',
    imageKey: 'penthouse_exit',
    challenges: [
      {
        id: 'r14-c1',
        label: 'ISO/OSI vs TCP/IP',
        type: 'choice',
        question: 'Qual è la differenza tra il modello ISO/OSI e il modello TCP/IP?',
        options: [
          'ISO/OSI ha 4 livelli e TCP/IP ha 12 livelli.',
          'ISO/OSI è il modello teorico a 7 livelli (per standardizzare e insegnare); TCP/IP è il modello pratico a 4 livelli, standard de facto nell’industria.',
          'TCP/IP è un cavo Ethernet, mentre ISO/OSI è una marca di router.',
          'Nel modello a livelli ogni livello comunica solo con il livello più basso del PC remoto.',
        ],
        correctIndex: 1,
        acceptedAnswers: [],
        hint: 'Ricorda: ogni livello dialoga solo con il proprio livello omologo sull’altro dispositivo.',
        explanation:
          'ISO/OSI (7 livelli) è il riferimento teorico e didattico; TCP/IP (4 livelli: Accesso alla rete, Internet, Trasporto, Applicazione) lo semplifica ed è lo standard reale di Internet.',
        x: 28,
        y: 68,
      },
      {
        id: 'r14-c2',
        label: 'Livello Applicazione',
        type: 'choice',
        question: 'Quali livelli del modello ISO/OSI confluiscono nel livello 4 “Applicazione” del TCP/IP?',
        options: [
          '7 Applicazione, 6 Presentazione e 5 Sessione.',
          '4 Trasporto e 3 Rete.',
          '2 Collegamento Dati e 1 Fisico.',
          'Solo il livello 1 Fisico.',
        ],
        correctIndex: 0,
        acceptedAnswers: [],
        hint: 'Sono i tre livelli più alti della pila ISO/OSI, quelli più vicini all’utente.',
        explanation:
          'Nel TCP/IP i livelli ISO/OSI 7 (Applicazione), 6 (Presentazione) e 5 (Sessione) sono riuniti nel livello Applicazione; Trasporto resta 4; Internet corrisponde a 3 (Rete); Accesso alla rete unisce 2 e 1.',
        x: 45,
        y: 56,
      },
      {
        id: 'r14-c3',
        label: 'TCP vs UDP',
        type: 'text',
        question:
          'Al livello Trasporto, TCP è affidabile e ricontrolla i pacchetti (download, videochiamate professionali). Qual è l’acronimo del protocollo veloce ma SENZA garanzia di consegna, ideale per i videogame online?',
        options: ['', '', '', ''],
        correctIndex: 0,
        acceptedAnswers: ['udp'],
        hint: 'Tre lettere: U… D… P…',
        explanation:
          'UDP privilegia la bassa latenza senza ritrasmettere i pacchetti persi (ideale per videogame online); TCP invece numera i pacchetti e ne garantisce l’arrivo completo e ordinato.',
        x: 64,
        y: 53,
      },
      {
        id: 'r14-c4',
        label: 'Protocolli e posta',
        type: 'choice',
        question:
          'Quale associazione tra protocolli applicativi e analogia postale del modello TCP/IP è corretta?',
        options: [
          'HTTP = invio e-mail, SMTP = videogame, FTP = citofono condominiale.',
          'Nell’analogia postale il livello Accesso alla rete è chi scrive la lettera.',
          'SMTP serve per tradurre gli indirizzi IP privati in IP pubblico.',
          'HTTP = web, SMTP = invio e-mail, FTP/FTPS = trasferimento file; nell’analogia postale il livello Rete/Internet (IP) è il GPS che sceglie il percorso.',
        ],
        correctIndex: 3,
        acceptedAnswers: [],
        hint: 'Mittente = Applicazione, Corriere = Trasporto (TCP), GPS = Rete/Internet (IP), Camion e strade = Accesso alla rete.',
        explanation:
          'HTTP gestisce la navigazione web, SMTP l’invio di posta elettronica e FTP (o FTPS sicuro) il trasferimento file client-server. Nell’analogia postale: Applicazione = mittente, Trasporto = corriere centrale, Internet = GPS, Accesso alla rete = camion e strade.',
        x: 82,
        y: 44,
      },
    ],
  },
];

export const STUDY_SHEET_ITEMS: StudySheetItem[] = [
  {
    term: 'LAN / WAN',
    summary: 'Rete locale (casa, scuola, ufficio) / Rete geografica (Internet)',
    detail: 'Metafora: condominio / intera metropoli',
  },
  {
    term: 'Router',
    summary: 'Collega reti diverse ed esegue instradamento (routing)',
    detail: 'Livello 3 · Svincolo stradale / postino',
  },
  {
    term: 'Switch',
    summary: 'Collega dispositivi nella stessa LAN verso la porta corretta',
    detail: 'Livello 2 · Centralinista / vigile urbano',
  },
  {
    term: 'Gateway',
    summary: 'Porta d’uscita e controllo dalla LAN verso la WAN',
    detail: 'Portone del palazzo',
  },
  {
    term: 'Modem',
    summary: 'Traduce il segnale dell’operatore (cavo/fibra) in digitale e viceversa',
    detail: 'Traduttore simultaneo',
  },
  {
    term: 'Indirizzo IP',
    summary: 'Indirizzo logico univoco (4 blocchi 0–255 separati da punti)',
    detail: 'Livello 3 · Rete (quartiere) + Host (casa)',
  },
  {
    term: 'IP pubblico / privato',
    summary: 'Visibile su Internet (da ISP) / Usato solo nella LAN (da router)',
    detail: 'Privati: 10.x, 172.16–31.x, 192.168.x',
  },
  {
    term: 'IP dinamico / statico',
    summary: 'Cambia a ogni connessione / Resta sempre identico',
    detail: 'Statico: server, stampanti, telecamere',
  },
  {
    term: 'Subnet mask (/24)',
    summary: 'Separa la parte rete dalla parte host (es. 255.255.255.0)',
    detail: '2⁸ = 256 totali → 254 utili (.0 rete, .255 broadcast)',
  },
  {
    term: 'IPv4 / IPv6',
    summary: '32 bit decimale (~4,3 mld) / 128 bit esadecimale (~340 undecilioni)',
    detail: 'Rubrica esaurita / Parcheggio sconfinato',
  },
  {
    term: 'MAC address',
    summary: 'Indirizzo fisico di 48 bit (6 coppie esadecimali) della scheda di rete',
    detail: 'Livello 2 · Carta d’identità hardware',
  },
  {
    term: 'MAC Randomization',
    summary: 'Genera MAC casuali e temporanei sulle reti Wi-Fi pubbliche',
    detail: 'Privacy: evita il tracciamento',
  },
  {
    term: 'DHCP',
    summary: 'ASSEGNA automaticamente IP privato, subnet mask e gateway',
    detail: 'Opera dentro la LAN · Receptionist',
  },
  {
    term: 'NAT',
    summary: 'TRADUCE IP privati interni nell’unico IP pubblico e viceversa',
    detail: 'Sul confine LAN/Internet · Portiere',
  },
  {
    term: 'ipconfig /all',
    summary: 'Mostra IP, subnet mask, gateway, MAC address e server DHCP',
    detail: 'Windows (Linux/macOS: ip a / ifconfig)',
  },
  {
    term: 'Client-Server / P2P',
    summary: 'Ruoli gerarchici (single point of failure) / Nodi tutti uguali',
    detail: 'Web standard / BitTorrent, blockchain',
  },
  {
    term: 'ISO/OSI / TCP/IP',
    summary: 'Modello teorico a 7 livelli / Modello pratico a 4 livelli',
    detail: 'Applicazione TCP/IP = livelli 7, 6, 5 OSI',
  },
  {
    term: 'TCP / UDP',
    summary: 'Trasporto affidabile con controllo / Veloce senza garanzia',
    detail: 'Download, call / Videogame online',
  },
  {
    term: 'HTTP / SMTP / FTP(S)',
    summary: 'Navigazione web / Invio e-mail / Trasferimento file (sicuro)',
    detail: 'Livello Applicazione',
  },
];

export function cloneDefaultRooms(): Room[] {
  return structuredClone(DEFAULT_ROOMS);
}
