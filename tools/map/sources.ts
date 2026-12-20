// Source data for the simplified map of Western Europe in 1180.
//
// Coastlines are hand-drawn and deliberately smoothed: a few dozen points per
// landmass, in [longitude, latitude]. Province capitals use real city
// coordinates. Ownership follows the 1180 political situation, simplified
// (vassals are folded into their liege, small lordships into a neighbour).

export type LonLat = [number, number];

export const BOUNDS = { lonMin: -11, lonMax: 19, latMin: 35.5, latMax: 59 };

/** Mainland Europe, clockwise from Gibraltar. The eastern edge at 18.6°E is the map edge. */
const MAINLAND: LonLat[] = [
  [-5.35, 36.14], [-5.6, 36.0], [-6.3, 36.5], [-6.95, 37.2], [-7.9, 37.0], [-8.99, 37.02],
  [-8.87, 37.95], [-9.5, 38.7], [-9.38, 39.36], [-8.75, 40.6], [-8.68, 41.15], [-8.9, 42.2],
  [-9.3, 42.9], [-8.4, 43.37], [-7.87, 43.77], [-5.66, 43.55], [-3.8, 43.47], [-2.95, 43.37],
  [-1.98, 43.32], [-1.56, 43.48], [-1.2, 44.65], [-1.1, 45.6], [-1.15, 46.15], [-1.8, 46.5],
  [-2.2, 47.27], [-3.1, 47.5], [-3.4, 47.7], [-4.37, 47.8], [-4.75, 48.38], [-4.0, 48.72],
  [-2.0, 48.65], [-1.5, 48.63], [-1.62, 49.65], [-1.95, 49.72], [-1.26, 49.67], [-0.3, 49.33],
  [0.1, 49.48], [1.08, 49.93], [1.6, 50.2], [1.6, 50.73], [1.86, 50.96], [2.37, 51.04],
  [2.9, 51.23], [3.6, 51.42], [4.1, 51.95], [4.75, 52.96], [5.5, 53.4], [6.9, 53.45],
  [7.2, 53.3], [8.1, 53.6], [8.7, 53.9], [8.9, 54.5], [8.4, 55.5], [8.1, 56.5], [8.6, 57.1],
  [10.6, 57.75], [10.5, 57.4], [10.2, 56.15], [9.75, 55.56], [9.45, 54.8], [10.15, 54.35],
  [10.87, 53.95], [11.45, 53.9], [12.1, 54.18], [13.1, 54.3], [14.0, 54.0], [14.6, 53.9],
  [15.6, 54.18], [16.4, 54.43], [17.6, 54.77], [18.6, 54.5],
  // map edge
  [18.6, 42.6],
  // Adriatic coast, heading north-west
  [17.6, 43.0], [16.4, 43.5], [15.2, 44.1], [14.4, 45.33], [13.75, 45.65], [12.33, 45.44],
  [12.5, 44.95], [12.3, 44.4], [12.57, 44.06], [13.5, 43.62], [14.2, 42.46], [15.0, 42.0],
  [16.2, 41.9], [15.9, 41.6], [16.87, 41.13], [17.95, 40.64], [18.5, 40.15], [18.36, 39.8],
  [17.98, 40.05], [17.2, 40.47], [16.5, 39.75], [17.12, 39.08], [16.5, 38.4], [15.65, 38.0],
  // Tyrrhenian coast, heading north
  [15.7, 38.25], [15.9, 38.67], [16.0, 39.36], [15.6, 40.07], [14.75, 40.68], [14.25, 40.85],
  [13.57, 41.2], [12.63, 41.45], [12.28, 41.73], [11.8, 42.1], [11.2, 42.45], [10.5, 42.93],
  [10.3, 43.55], [9.85, 44.1], [8.93, 44.4], [8.48, 44.3], [8.0, 43.88], [7.27, 43.7],
  [5.93, 43.1], [5.37, 43.3], [4.6, 43.4], [3.88, 43.55], [3.2, 43.1], [3.05, 42.6],
  [3.3, 42.32], [2.17, 41.38], [1.25, 41.1], [0.85, 40.7], [0.0, 39.98], [-0.33, 39.47],
  [0.23, 38.73], [-0.48, 38.35], [-0.98, 37.6], [-2.2, 36.73], [-2.47, 36.83], [-4.42, 36.72],
  [-4.9, 36.5],
];

const GREAT_BRITAIN: LonLat[] = [
  [-5.7, 50.07], [-5.2, 49.96], [-4.15, 50.35], [-3.64, 50.22], [-3.4, 50.62], [-2.45, 50.6],
  [-1.95, 50.7], [-1.3, 50.8], [-0.78, 50.72], [-0.13, 50.82], [0.25, 50.73], [0.97, 50.91],
  [1.38, 51.13], [1.45, 51.38], [0.9, 51.55], [1.15, 51.78], [1.3, 51.95], [1.75, 52.47],
  [1.3, 52.93], [0.5, 52.95], [0.2, 52.8], [0.34, 53.14], [0.12, 53.58], [-0.08, 54.12],
  [-0.6, 54.49], [-1.15, 54.63], [-1.42, 55.0], [-2.0, 55.77], [-2.5, 56.0], [-2.58, 56.28],
  [-2.85, 56.45], [-2.08, 57.15], [-1.82, 57.6], [-2.0, 57.69], [-3.3, 57.7], [-4.2, 57.5],
  [-3.77, 57.86], [-3.08, 58.44], [-3.03, 58.64], [-3.37, 58.67], [-5.0, 58.62], [-5.3, 58.2],
  [-5.7, 57.6], [-5.7, 57.28], [-5.83, 57.0], [-6.22, 56.72], [-5.47, 56.41], [-5.8, 55.3],
  [-4.63, 55.46], [-5.1, 55.0], [-4.86, 54.63], [-3.5, 54.95], [-3.6, 54.5], [-2.9, 54.07],
  [-3.05, 53.82], [-3.05, 53.42], [-3.2, 53.35], [-3.85, 53.33], [-4.6, 53.3], [-4.75, 52.8],
  [-4.08, 52.41], [-4.7, 52.1], [-5.3, 51.88], [-5.05, 51.7], [-3.95, 51.6], [-3.17, 51.47],
  [-2.65, 51.6], [-3.0, 51.35], [-3.47, 51.2], [-4.53, 51.02], [-4.94, 50.55],
];

const IRELAND: LonLat[] = [
  [-7.37, 55.38], [-6.15, 55.22], [-5.9, 54.6], [-5.45, 54.4], [-6.35, 54.0], [-6.1, 53.35],
  [-6.0, 52.97], [-6.36, 52.17], [-7.0, 52.15], [-8.3, 51.8], [-9.8, 51.45], [-10.45, 52.12],
  [-9.9, 52.56], [-9.0, 53.2], [-10.2, 53.4], [-10.0, 54.3], [-8.6, 54.3], [-8.7, 54.65],
  [-8.3, 55.15],
];

const SICILY: LonLat[] = [
  [15.65, 38.27], [15.1, 37.5], [15.25, 37.05], [15.08, 36.65], [14.5, 36.75], [13.5, 37.1],
  [12.43, 37.8], [12.6, 38.1], [13.36, 38.12], [14.3, 38.02], [15.25, 38.25],
];

const SARDINIA: LonLat[] = [
  [9.2, 41.25], [9.8, 40.9], [9.7, 40.0], [9.55, 39.15], [8.95, 39.05], [8.4, 38.9],
  [8.45, 39.7], [8.2, 40.6], [8.55, 40.95],
];

const CORSICA: LonLat[] = [
  [9.4, 43.0], [9.55, 42.6], [9.4, 41.6], [9.2, 41.37], [8.6, 41.7], [8.65, 42.4], [9.3, 42.75],
];

const ZEALAND: LonLat[] = [
  [12.6, 56.05], [12.5, 55.65], [12.2, 55.25], [11.2, 55.2], [10.95, 55.7], [11.8, 56.0],
];

export const LANDMASSES: { id: string; outline: LonLat[] }[] = [
  { id: 'mainland', outline: MAINLAND },
  { id: 'britain', outline: GREAT_BRITAIN },
  { id: 'ireland', outline: IRELAND },
  { id: 'sicily', outline: SICILY },
  { id: 'sardinia', outline: SARDINIA },
  { id: 'corsica', outline: CORSICA },
  { id: 'zealand', outline: ZEALAND },
];

/** Short sea crossings that armies can use, as two points [lon, lat] on either shore. */
export const STRAITS: [LonLat, LonLat][] = [
  [[1.2, 51.1], [1.9, 50.85]], // Dover – Calais
  [[15.3, 38.1], [16.0, 38.5]], // Strait of Messina
  [[11.3, 55.4], [9.9, 55.5]], // Great Belt
  [[9.2, 41.45], [9.25, 41.15]], // Bonifacio
  [[-6.2, 53.35], [-4.4, 53.25]], // Dublin – Anglesey
  [[-5.5, 54.6], [-5.0, 54.85]], // North Channel
];

export interface NationSource {
  id: string;
  name: string;
  color: string;
  capital: string; // province id
}

export const NATIONS: NationSource[] = [
  { id: 'ENG', name: 'Kingdom of England', color: '#c0392b', capital: 'london' },
  { id: 'FRA', name: 'Kingdom of France', color: '#2e5eaa', capital: 'paris' },
  { id: 'HRE', name: 'Holy Roman Empire', color: '#d4a017', capital: 'mainz' },
  { id: 'CAS', name: 'Kingdom of Castile', color: '#8e44ad', capital: 'toledo' },
  { id: 'LEO', name: 'Kingdom of León', color: '#a5527a', capital: 'leon' },
  { id: 'POR', name: 'Kingdom of Portugal', color: '#1e8449', capital: 'coimbra' },
  { id: 'NAV', name: 'Kingdom of Navarre', color: '#d35400', capital: 'pamplona' },
  { id: 'ARA', name: 'Crown of Aragon', color: '#e8b923', capital: 'zaragoza' },
  { id: 'ALM', name: 'Almohad Caliphate', color: '#3b7d6e', capital: 'seville' },
  { id: 'SCO', name: 'Kingdom of Scotland', color: '#2c3e8f', capital: 'perth' },
  { id: 'IRL', name: 'Irish Kingdoms', color: '#58a65c', capital: 'connacht' },
  { id: 'WAL', name: 'Welsh Principalities', color: '#a93226', capital: 'gwynedd' },
  { id: 'DEN', name: 'Kingdom of Denmark', color: '#b03a2e', capital: 'zealand' },
  { id: 'POL', name: 'Duchy of Poland', color: '#cd6155', capital: 'greater_poland' },
  { id: 'HUN', name: 'Kingdom of Hungary', color: '#6e8b3d', capital: 'gyor' },
  { id: 'VEN', name: 'Republic of Venice', color: '#9b2335', capital: 'venice' },
  { id: 'PAP', name: 'Papal States', color: '#f0e6c8', capital: 'rome' },
  { id: 'SIC', name: 'Kingdom of Sicily', color: '#5d6d7e', capital: 'palermo' },
];

export interface ProvinceSource {
  id: string;
  name: string;
  city: string;
  at: LonLat;
  nation: string;
}

const p = (id: string, name: string, city: string, lon: number, lat: number, nation: string): ProvinceSource => ({
  id, name, city, at: [lon, lat], nation,
});

/** Every town on the map. A few are province capitals (see PROVINCE_CAPITALS); the rest name regions. */
export const TOWNS: ProvinceSource[] = [
  // Kingdom of England (Angevin lands of Henry II)
  p('london', 'Middlesex', 'London', -0.12, 51.51, 'ENG'),
  p('kent', 'Kent', 'Canterbury', 1.08, 51.28, 'ENG'),
  p('wessex', 'Wessex', 'Winchester', -1.31, 51.06, 'ENG'),
  p('devon', 'Devon and Cornwall', 'Exeter', -3.53, 50.72, 'ENG'),
  p('gloucester', 'Gloucestershire', 'Gloucester', -2.24, 51.86, 'ENG'),
  p('oxford', 'Oxfordshire', 'Oxford', -1.26, 51.75, 'ENG'),
  p('east_anglia', 'East Anglia', 'Norwich', 1.3, 52.63, 'ENG'),
  p('lincoln', 'Lindsey', 'Lincoln', -0.54, 53.23, 'ENG'),
  p('york', 'Yorkshire', 'York', -1.08, 53.96, 'ENG'),
  p('durham', 'Northumbria', 'Durham', -1.57, 54.78, 'ENG'),
  p('chester', 'Cheshire', 'Chester', -2.89, 53.19, 'ENG'),
  p('pembroke', 'Pembroke', 'Pembroke', -4.92, 51.67, 'ENG'),
  p('dublin', 'Dublin', 'Dublin', -6.26, 53.35, 'ENG'),
  p('waterford', 'Waterford', 'Waterford', -7.11, 52.26, 'ENG'),
  p('normandy', 'Upper Normandy', 'Rouen', 1.1, 49.44, 'ENG'),
  p('caen', 'Lower Normandy', 'Caen', -0.37, 49.18, 'ENG'),
  p('rennes', 'Brittany', 'Rennes', -1.68, 48.11, 'ENG'),
  p('cornouaille', 'Cornouaille', 'Quimper', -4.1, 48.0, 'ENG'),
  p('maine', 'Maine', 'Le Mans', 0.2, 48.0, 'ENG'),
  p('anjou', 'Anjou', 'Angers', -0.55, 47.47, 'ENG'),
  p('touraine', 'Touraine', 'Tours', 0.69, 47.39, 'ENG'),
  p('poitou', 'Poitou', 'Poitiers', 0.34, 46.58, 'ENG'),
  p('limousin', 'Limousin', 'Limoges', 1.26, 45.83, 'ENG'),
  p('guyenne', 'Guyenne', 'Bordeaux', -0.58, 44.84, 'ENG'),
  p('gascony', 'Gascony', 'Bayonne', -1.2, 43.6, 'ENG'),
  p('agenais', 'Agenais', 'Agen', 0.62, 44.2, 'ENG'),
  p('saintonge', 'Saintonge', 'Saintes', -0.63, 45.75, 'ENG'),

  // Kingdom of France (royal domain and great vassals)
  p('paris', 'Île-de-France', 'Paris', 2.35, 48.86, 'FRA'),
  p('orleans', 'Orléanais', 'Orléans', 1.9, 47.9, 'FRA'),
  p('blois', 'Blois', 'Blois', 1.33, 47.59, 'FRA'),
  p('berry', 'Berry', 'Bourges', 2.4, 47.08, 'FRA'),
  p('champagne', 'Champagne', 'Troyes', 4.08, 48.3, 'FRA'),
  p('reims', 'Rémois', 'Reims', 4.03, 49.26, 'FRA'),
  p('boulogne', 'Artois', 'Arras', 2.4, 50.5, 'FRA'),
  p('flanders', 'Flanders', 'Bruges', 3.22, 51.21, 'FRA'),
  p('picardy', 'Picardy', 'Amiens', 2.3, 49.9, 'FRA'),
  p('burgundy', 'Burgundy', 'Dijon', 5.04, 47.32, 'FRA'),
  p('nevers', 'Nivernais', 'Nevers', 3.16, 46.99, 'FRA'),
  p('auvergne', 'Auvergne', 'Clermont', 3.08, 45.78, 'FRA'),
  p('toulouse', 'Toulouse', 'Toulouse', 1.44, 43.6, 'FRA'),
  p('narbonne', 'Languedoc', 'Narbonne', 2.9, 43.25, 'FRA'),
  p('rouergue', 'Rouergue', 'Rodez', 2.57, 44.35, 'FRA'),
  p('montpellier', 'Montpellier', 'Montpellier', 3.88, 43.65, 'FRA'),

  // Holy Roman Empire
  p('provence_hre', 'Dauphiné', 'Grenoble', 5.72, 45.19, 'HRE'),
  p('lyon', 'Lyonnais', 'Lyon', 4.83, 45.76, 'HRE'),
  p('franche_comte', 'Free County', 'Besançon', 6.02, 47.24, 'HRE'),
  p('swiss', 'Upper Swabia', 'Zürich', 8.54, 47.37, 'HRE'),
  p('alsace', 'Alsace', 'Strasbourg', 7.75, 48.58, 'HRE'),
  p('lorraine', 'Lorraine', 'Metz', 6.18, 49.12, 'HRE'),
  p('liege', 'Liège', 'Liège', 5.57, 50.63, 'HRE'),
  p('brabant', 'Brabant', 'Leuven', 4.7, 50.88, 'HRE'),
  p('utrecht', 'Holland', 'Utrecht', 5.12, 52.09, 'HRE'),
  p('frisia', 'Frisia', 'Groningen', 6.57, 53.22, 'HRE'),
  p('cologne', 'Cologne', 'Cologne', 6.96, 50.94, 'HRE'),
  p('westphalia', 'Westphalia', 'Münster', 7.63, 51.96, 'HRE'),
  p('bremen', 'Bremen', 'Bremen', 8.8, 53.08, 'HRE'),
  p('holstein', 'Holstein', 'Lübeck', 10.69, 53.87, 'HRE'),
  p('saxony', 'Saxony', 'Brunswick', 10.52, 52.27, 'HRE'),
  p('magdeburg', 'Magdeburg', 'Magdeburg', 11.63, 52.13, 'HRE'),
  p('brandenburg', 'Brandenburg', 'Brandenburg', 12.55, 52.41, 'HRE'),
  p('mecklenburg', 'Mecklenburg', 'Schwerin', 11.4, 53.63, 'HRE'),
  p('pomerania', 'Pomerania', 'Szczecin', 14.55, 53.43, 'HRE'),
  p('meissen', 'Meissen', 'Meissen', 13.47, 51.16, 'HRE'),
  p('thuringia', 'Thuringia', 'Erfurt', 11.03, 50.98, 'HRE'),
  p('hesse', 'Hesse', 'Kassel', 9.48, 51.31, 'HRE'),
  p('mainz', 'Rhineland', 'Mainz', 8.27, 50.0, 'HRE'),
  p('franconia', 'Franconia', 'Würzburg', 9.93, 49.79, 'HRE'),
  p('nuremberg', 'Nordgau', 'Nuremberg', 11.08, 49.45, 'HRE'),
  p('swabia', 'Swabia', 'Augsburg', 10.9, 48.37, 'HRE'),
  p('wurttemberg', 'Württemberg', 'Stuttgart', 9.18, 48.78, 'HRE'),
  p('bavaria', 'Bavaria', 'Regensburg', 12.1, 49.02, 'HRE'),
  p('salzburg', 'Salzburg', 'Salzburg', 13.05, 47.8, 'HRE'),
  p('austria', 'Austria', 'Vienna', 16.37, 48.21, 'HRE'),
  p('styria', 'Styria', 'Graz', 15.44, 47.07, 'HRE'),
  p('carinthia', 'Carinthia', 'Klagenfurt', 14.3, 46.62, 'HRE'),
  p('tyrol', 'Tyrol', 'Trento', 11.12, 46.07, 'HRE'),
  p('bohemia', 'Bohemia', 'Prague', 14.42, 50.09, 'HRE'),
  p('plzen', 'West Bohemia', 'Plzeň', 13.38, 49.75, 'HRE'),
  p('moravia', 'Moravia', 'Brno', 16.6, 49.2, 'HRE'),
  p('olomouc', 'North Moravia', 'Olomouc', 17.25, 49.59, 'HRE'),
  p('lombardy', 'Lombardy', 'Milan', 9.19, 45.46, 'HRE'),
  p('piedmont', 'Piedmont', 'Turin', 7.68, 45.07, 'HRE'),
  p('liguria', 'Liguria', 'Genoa', 8.93, 44.45, 'HRE'),
  p('verona', 'Verona', 'Verona', 10.99, 45.44, 'HRE'),
  p('bologna', 'Romagna', 'Bologna', 11.34, 44.49, 'HRE'),
  p('tuscany', 'Tuscany', 'Florence', 11.26, 43.77, 'HRE'),
  p('pisa', 'Pisa', 'Pisa', 10.45, 43.72, 'HRE'),
  p('friuli', 'Friuli', 'Aquileia', 13.37, 45.85, 'HRE'),
  p('corsica', 'Corsica', 'Corte', 9.15, 42.3, 'HRE'),
  p('sardinia', 'Sardinia', 'Cagliari', 9.0, 39.5, 'HRE'),

  // Republic of Venice
  p('venice', 'Venice', 'Venice', 12.25, 45.47, 'VEN'),
  p('treviso', 'Treviso', 'Treviso', 12.24, 45.75, 'VEN'),

  // Papal States
  p('rome', 'Latium', 'Rome', 12.5, 41.9, 'PAP'),
  p('umbria', 'Umbria', 'Perugia', 12.39, 43.11, 'PAP'),
  p('ancona', 'March of Ancona', 'Ancona', 13.4, 43.5, 'PAP'),

  // Kingdom of Sicily
  p('naples', 'Campania', 'Naples', 14.3, 40.9, 'SIC'),
  p('abruzzo', 'Abruzzo', 'Chieti', 14.17, 42.35, 'SIC'),
  p('apulia', 'Apulia', 'Bari', 16.8, 41.1, 'SIC'),
  p('taranto', 'Terra d’Otranto', 'Taranto', 17.3, 40.5, 'SIC'),
  p('calabria', 'Calabria', 'Cosenza', 16.25, 39.3, 'SIC'),
  p('palermo', 'Sicily', 'Palermo', 13.4, 38.0, 'SIC'),
  p('messina', 'Val Demone', 'Messina', 15.0, 37.6, 'SIC'),

  // Kingdom of Portugal
  p('coimbra', 'Coimbra', 'Coimbra', -8.43, 40.21, 'POR'),
  p('lisbon', 'Estremadura', 'Lisbon', -9.1, 38.75, 'POR'),
  p('braga', 'Entre-Douro-e-Minho', 'Braga', -8.43, 41.55, 'POR'),
  p('evora', 'Alentejo', 'Évora', -7.91, 38.57, 'POR'),

  // Kingdom of León
  p('leon', 'León', 'León', -5.57, 42.6, 'LEO'),
  p('galicia', 'Galicia', 'Santiago', -8.3, 42.88, 'LEO'),
  p('asturias', 'Asturias', 'Oviedo', -5.85, 43.3, 'LEO'),
  p('salamanca', 'Salamanca', 'Salamanca', -5.66, 40.97, 'LEO'),

  // Kingdom of Castile
  p('toledo', 'Toledo', 'Toledo', -4.02, 39.86, 'CAS'),
  p('burgos', 'Burgos', 'Burgos', -3.7, 42.34, 'CAS'),
  p('segovia', 'Segovia', 'Segovia', -4.12, 40.95, 'CAS'),
  p('cuenca', 'Cuenca', 'Cuenca', -2.13, 40.07, 'CAS'),
  p('soria', 'Soria', 'Soria', -2.46, 41.76, 'CAS'),
  p('cantabria', 'Cantabria', 'Santillana', -4.05, 43.3, 'CAS'),
  p('madrid', 'Madrid', 'Madrid', -3.7, 40.42, 'CAS'),

  // Kingdom of Navarre
  p('pamplona', 'Navarre', 'Pamplona', -1.64, 42.81, 'NAV'),
  p('alava', 'Álava', 'Vitoria', -2.67, 42.85, 'NAV'),

  // Crown of Aragon
  p('zaragoza', 'Aragon', 'Zaragoza', -0.88, 41.65, 'ARA'),
  p('huesca', 'Huesca', 'Huesca', -0.41, 42.14, 'ARA'),
  p('barcelona', 'Barcelona', 'Barcelona', 2.1, 41.45, 'ARA'),
  p('lleida', 'Lleida', 'Lleida', 0.62, 41.62, 'ARA'),
  p('tarragona', 'Tarragona', 'Tarragona', 1.2, 41.15, 'ARA'),
  p('girona', 'Girona', 'Girona', 2.82, 41.98, 'ARA'),
  p('teruel', 'Teruel', 'Teruel', -1.1, 40.34, 'ARA'),
  p('roussillon', 'Roussillon', 'Perpignan', 2.85, 42.7, 'ARA'),
  p('provence', 'Provence', 'Aix', 5.45, 43.53, 'ARA'),

  // Almohad Caliphate (al-Andalus)
  p('seville', 'Seville', 'Seville', -5.98, 37.39, 'ALM'),
  p('cordoba', 'Córdoba', 'Córdoba', -4.78, 37.89, 'ALM'),
  p('granada', 'Granada', 'Granada', -3.6, 37.18, 'ALM'),
  p('malaga', 'Málaga', 'Málaga', -4.42, 36.78, 'ALM'),
  p('almeria', 'Almería', 'Almería', -2.46, 36.9, 'ALM'),
  p('murcia', 'Murcia', 'Murcia', -1.13, 37.98, 'ALM'),
  p('valencia', 'Valencia', 'Valencia', -0.45, 39.47, 'ALM'),
  p('badajoz', 'Badajoz', 'Badajoz', -6.97, 38.88, 'ALM'),
  p('caceres', 'Cáceres', 'Cáceres', -6.37, 39.47, 'ALM'),
  p('jaen', 'Jaén', 'Jaén', -3.79, 37.77, 'ALM'),
  p('algarve', 'Algarve', 'Silves', -8.3, 37.25, 'ALM'),

  // Kingdom of Scotland
  p('perth', 'Gowrie', 'Perth', -3.43, 56.4, 'SCO'),
  p('lothian', 'Lothian', 'Edinburgh', -3.19, 55.9, 'SCO'),
  p('aberdeen', 'Mar', 'Aberdeen', -2.2, 57.15, 'SCO'),
  p('moray', 'Moray', 'Inverness', -4.3, 57.45, 'SCO'),
  p('strathclyde', 'Strathclyde', 'Glasgow', -4.25, 55.86, 'SCO'),
  p('galloway', 'Galloway', 'Whithorn', -4.42, 54.9, 'SCO'),
  p('argyll', 'Argyll', 'Dunstaffnage', -5.3, 56.45, 'SCO'),
  p('caithness', 'Caithness', 'Thurso', -3.8, 58.3, 'SCO'),

  // Irish kingdoms
  p('connacht', 'Connacht', 'Tuam', -8.85, 53.51, 'IRL'),
  p('thomond', 'Thomond', 'Limerick', -8.63, 52.66, 'IRL'),
  p('desmond', 'Desmond', 'Cork', -8.47, 51.95, 'IRL'),
  p('ulster', 'Ulster', 'Armagh', -6.65, 54.35, 'IRL'),
  p('tyrconnell', 'Tír Chonaill', 'Donegal', -8.0, 54.7, 'IRL'),

  // Welsh principalities
  p('gwynedd', 'Gwynedd', 'Bangor', -4.13, 53.1, 'WAL'),
  p('deheubarth', 'Deheubarth', 'Carmarthen', -4.2, 51.95, 'WAL'),
  p('powys', 'Powys', 'Welshpool', -3.15, 52.66, 'WAL'),

  // Kingdom of Denmark
  p('zealand', 'Zealand', 'Roskilde', 12.08, 55.6, 'DEN'),
  p('jutland', 'Jutland', 'Viborg', 9.4, 56.45, 'DEN'),
  p('schleswig', 'Schleswig', 'Schleswig', 9.57, 54.52, 'DEN'),
  p('aalborg', 'North Jutland', 'Aalborg', 9.92, 57.05, 'DEN'),

  // Duchy of Poland (western part)
  p('greater_poland', 'Greater Poland', 'Poznań', 16.93, 52.41, 'POL'),
  p('silesia', 'Silesia', 'Wrocław', 17.04, 51.11, 'POL'),
  p('pomerelia', 'Pomerelia', 'Gdańsk', 18.2, 54.15, 'POL'),
  p('lubusz', 'Lubusz', 'Lubusz', 14.9, 52.4, 'POL'),

  // Kingdom of Hungary (western part)
  p('gyor', 'Győr', 'Győr', 17.63, 47.69, 'HUN'),
  p('pressburg', 'Pressburg', 'Pressburg', 17.4, 48.3, 'HUN'),
  p('zagreb', 'Slavonia', 'Zagreb', 15.98, 45.81, 'HUN'),
  p('pecs', 'Baranya', 'Pécs', 18.2, 46.07, 'HUN'),
  p('dalmatia', 'Dalmatia', 'Split', 16.6, 43.65, 'HUN'),
  p('zadar', 'Croatia', 'Knin', 15.9, 44.4, 'HUN'),
];

/** Areas that make a region mountainous or forested. [lon, lat, radius in degrees]. */
export const MOUNTAIN_ZONES: [number, number, number][] = [
  [9.5, 46.6, 1.4], [7.6, 46.2, 1.0], [12.0, 46.9, 1.4], [14.0, 47.2, 1.0], [6.6, 45.0, 0.8], // Alps
  [0.5, 42.6, 0.9], [-1.0, 42.9, 0.6], [2.0, 42.5, 0.5], // Pyrenees
  [-4.8, 43.05, 0.8], [-6.5, 42.9, 0.6], // Cantabrian range
  [-3.5, 37.05, 0.6], // Sierra Nevada
  [-4.5, 40.6, 0.5], // Sistema Central
  [2.9, 45.4, 0.7], // Massif Central
  [-4.8, 57.0, 1.3], [-3.6, 57.0, 0.6], // Highlands
  [-3.8, 52.8, 0.5], // Snowdonia / Cambrian
  [12.9, 42.6, 0.8], [14.0, 41.9, 0.6], [16.1, 39.4, 0.4], // Apennines
  [10.2, 44.3, 0.5],
  [13.0, 50.45, 0.5], // Ore mountains
  [15.8, 50.75, 0.45], // Sudetes
];

export const FOREST_ZONES: [number, number, number][] = [
  [8.2, 48.3, 0.6], // Black Forest
  [10.5, 50.6, 0.7], // Thuringian forest
  [6.5, 50.4, 0.7], // Ardennes / Eifel
  [13.4, 49.0, 0.6], // Bohemian forest
  [-1.3, 53.3, 0.3], // Sherwood
  [9.0, 51.9, 0.6], // Teutoburg / Weser hills
  [14.8, 46.4, 0.6], // Carniola
  [16.0, 52.9, 0.8], [13.5, 53.2, 0.6], // Pomeranian woods
  [-0.8, 44.3, 0.6], // Landes
];

export const RIVER_ZONES: [number, number, number][] = [
  [7.5, 50.3, 0.4], // Rhine gorge
  [-7.8, 41.2, 0.4], // Douro valley
  [14.3, 50.5, 0.3], // Elbe
  [4.75, 44.8, 0.4], // Rhône
  [16.0, 48.3, 0.4], // Danube (Wachau)
  [11.6, 48.8, 0.3],
  [1.0, 47.3, 0.3], // Loire
];

/** Known historical iron and gold sources, plus a few common ones. [lon, lat, radius]. */
export const IRON_SITES: [number, number, number][] = [
  [14.9, 47.5, 0.6], // Styrian Erzberg
  [-2.9, 43.2, 0.5], // Biscay iron
  [-2.6, 51.8, 0.4], // Forest of Dean
  [10.5, 51.8, 0.4], // Harz
  [6.4, 49.4, 0.4], // Lorraine
  [12.8, 49.9, 0.5], // Upper Palatinate
  [8.0, 50.9, 0.4], // Siegerland
  [9.6, 45.9, 0.4], // Bergamo valleys
  [2.0, 42.4, 0.3], // Catalan forges
  [-1.5, 54.6, 0.3], // Weardale
];

export const GOLD_SITES: [number, number, number][] = [
  [12.9, 47.1, 0.5], // Hohe Tauern
  [-7.1, 42.4, 0.4], // Las Médulas region
  [17.3, 48.5, 0.4], // Lesser Carpathians
  [10.5, 51.8, 0.25], // Harz (silver)
  [13.3, 50.7, 0.3], // Ore mountains (silver)
  [-4.0, 52.1, 0.25], // Dolaucothi
];

/**
 * The towns that are province capitals, with the province name. Provinces are
 * deliberately big (France has 5); each is split into up to 7 regions.
 */
const PROVINCE_CAPITALS: Record<string, string> = {
  // England (Angevin lands)
  london: 'Southern England', york: 'Northern England', gloucester: 'Western England',
  normandy: 'Normandy', anjou: 'Anjou', guyenne: 'Aquitaine', dublin: 'Lordship of Ireland',
  // France
  paris: 'Île-de-France', flanders: 'Flanders', champagne: 'Champagne', berry: 'Berry', toulouse: 'Toulouse',
  // Holy Roman Empire
  mainz: 'Rhineland', utrecht: 'Low Countries', saxony: 'Saxony', bavaria: 'Bavaria', swabia: 'Swabia', bohemia: 'Bohemia',
  lombardy: 'Lombardy', lorraine: 'Lorraine', austria: 'Austria', tuscany: 'Tuscany',
  corsica: 'Corsica', sardinia: 'Sardinia',
  // Italy
  venice: 'Venice', rome: 'Papal States', naples: 'Campania', apulia: 'Apulia', palermo: 'Sicily',
  // Iberia
  coimbra: 'Portugal', lisbon: 'Estremadura', leon: 'León', galicia: 'Galicia', toledo: 'Toledo', burgos: 'Old Castile',
  pamplona: 'Navarre', zaragoza: 'Aragon', barcelona: 'Catalonia', provence: 'Provence',
  seville: 'Seville', cordoba: 'Córdoba', granada: 'Granada', valencia: 'Valencia',
  // British Isles
  perth: 'Scotia', moray: 'Moray', lothian: 'Lothian', gwynedd: 'Wales',
  connacht: 'Connacht', desmond: 'Munster', ulster: 'Ulster',
  // North and east
  zealand: 'Zealand', jutland: 'Jutland', greater_poland: 'Greater Poland', silesia: 'Silesia',
  gyor: 'Western Hungary', zagreb: 'Croatia',
};

export const PROVINCES: ProvinceSource[] = TOWNS.filter((t) => t.id in PROVINCE_CAPITALS)
  .map((t) => ({ ...t, name: PROVINCE_CAPITALS[t.id] }));

/** Small states grow less far from their capital (higher = smaller province). */
export const PROVINCE_COST: Record<string, number> = { venice: 3, rome: 1.4, pamplona: 1.3 };
