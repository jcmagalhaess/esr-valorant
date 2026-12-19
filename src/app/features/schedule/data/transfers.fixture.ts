import { ITransfer, ITransferTeam } from '../models/transfer.model';

// Dados fixos, como o resto da agenda. As notas são texto puro de propósito:
// é por aí que uma nota de imprensa com HTML chegaria da API, e a defesa é a
// interpolação do Angular, no render — não uma limpeza aqui.

const DAY = 24 * 60 * 60_000;

const from = (daysAgo: number): string => new Date(Date.now() - daysAgo * DAY).toISOString();

const TEAMS: Record<string, ITransferTeam> = {
  leviatan: { id: 'leviatan', name: 'LEVIATÁN', logo: 'leviatan' },
  sentinels: { id: 'sentinels', name: 'Sentinels', logo: 'sentinels' },
  g2: { id: 'g2-esports', name: 'G2 Esports', logo: 'g2-esports' },
  loud: { id: 'loud-gc', name: 'LOUD GC', logo: 'loud-gc' },
  mibr: { id: 'mibr-gc', name: 'MIBR GC', logo: 'mibr-gc' },
  liquid: { id: 'team-liquid-brazil', name: 'Team Liquid Brazil', logo: 'team-liquid-brazil' },
  tbs: { id: 'tbs-gc', name: 'TBS GC', logo: 'tbs-gc' },
  fnatic: { id: 'fnatic', name: 'FNATIC', logo: 'fnatic' },
  prx: { id: 'paper-rex', name: 'Paper Rex', logo: 'paper-rex' },
  drx: { id: 'drx', name: 'DRX', logo: 'drx' },
};

export const TRANSFERS: readonly ITransfer[] = [
  {
    id: 't-aspas',
    status: 'official',
    date: from(1),
    player: { id: 'aspas', nickname: 'aspas', agent: 'Jett', agentAvatar: 'jett' },
    from: TEAMS['leviatan'],
    to: TEAMS['mibr'],
    note: 'Contrato até o fim da temporada, com opção de renovação.',
  },
  {
    id: 't-zekken',
    status: 'rumor',
    date: from(2),
    player: { id: 'zekken', nickname: 'zekken', agent: 'Raze', agentAvatar: 'raze' },
    from: TEAMS['sentinels'],
    to: TEAMS['g2'],
    note: 'Conversas em estágio inicial, segundo fontes próximas às equipes.',
  },
  {
    id: 't-trent',
    status: 'free-agent',
    date: from(3),
    player: { id: 'trent', nickname: 'trent', agent: 'Omen', agentAvatar: 'omen' },
    from: TEAMS['g2'],
    to: null,
    note: 'Liberado após o fim do contrato.',
  },
  {
    id: 't-cauanzin',
    status: 'official',
    date: from(4),
    player: { id: 'cauanzin', nickname: 'Cauanzin', agent: 'Killjoy', agentAvatar: 'killjoy' },
    from: TEAMS['loud'],
    to: TEAMS['liquid'],
  },
  {
    id: 't-derke',
    status: 'rumor',
    date: from(5),
    player: { id: 'derke', nickname: 'Derke', agent: 'Jett', agentAvatar: 'jett' },
    from: TEAMS['fnatic'],
    to: TEAMS['prx'],
    note: 'Negociação travada no valor da multa rescisória.',
  },
  {
    id: 't-mila',
    status: 'official',
    date: from(6),
    player: { id: 'mila', nickname: 'Mila', agent: 'Omen', agentAvatar: 'omen' },
    from: null,
    to: TEAMS['tbs'],
    note: 'Estava livre desde a saída da equipe anterior.',
  },
  {
    id: 't-zest',
    status: 'free-agent',
    date: from(8),
    player: { id: 'zest', nickname: 'Zest', agent: 'Killjoy', agentAvatar: 'killjoy' },
    from: TEAMS['drx'],
    to: null,
  },
  {
    id: 't-bizerra',
    status: 'rumor',
    date: from(9),
    player: { id: 'bizerra', nickname: 'Bizerra', agent: 'Raze', agentAvatar: 'raze' },
    from: TEAMS['mibr'],
    to: TEAMS['loud'],
  },
];
