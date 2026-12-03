// prisma/seed.ts
import { PrismaClient, SubjectType, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

type CareerCode = 'INGINF' | 'INGM' | 'INGAMB' | 'ADM' | 'TUR';

interface SubjectSeed {
  code: string;
  name: string;
  credits: number;
  minCreditsRequired?: number;
  semester: number;
  type?: SubjectType;
  mention?: string;
  prereq?: string[];
}

interface CareerCatalog {
  code: CareerCode;
  name: string;
  totalCredits: number;
  mentions: string[];
  subjects: SubjectSeed[];
}

const CATALOG: CareerCatalog[] = [
  // =========================================================================
  // 1. INGENIERÍA INFORMÁTICA (INGINF)
  // =========================================================================
  {
    code: 'INGINF',
    name: 'Ingeniería Informática',
    totalCredits: 225,
    mentions: [
      'Redes y Telecomunicaciones',
      'Gestión de Datos',
      'Seguridad Informática',
      'Automatización de Procesos',
    ],
    subjects: [
      // Semestre I
      { code: 'LEN-113', name: 'Lenguaje y Comunicación I', credits: 3, semester: 1 },
      { code: 'ING-113', name: 'Inglés I', credits: 3, semester: 1 },
      { code: 'INF-102', name: 'Informática Básica', credits: 2, semester: 1 },
      { code: 'CAL-114', name: 'Cálculo I', credits: 4, semester: 1 },
      { code: 'CIE-102', name: 'Ciencia e Ingeniería', credits: 2, semester: 1 },
      { code: 'LOG-103', name: 'Lógica', credits: 3, semester: 1 },
      { code: 'TID-102', name: 'Técnicas de Investigación Documental', credits: 2, semester: 1 },
      { code: 'DPT-102', name: 'Deporte', credits: 2, semester: 1 },
      // Semestre II
      { code: 'LEN-223', name: 'Lenguaje y Comunicación II', credits: 3, semester: 2, prereq: ['LEN-113'] },
      { code: 'ING-223', name: 'Inglés II', credits: 3, semester: 2, prereq: ['ING-113'] },
      { code: 'ALG-203', name: 'Álgebra Lineal', credits: 3, semester: 2, prereq: ['CAL-114'] },
      { code: 'CAL-224', name: 'Cálculo II', credits: 4, semester: 2, prereq: ['CAL-114'] },
      { code: 'FIS-214', name: 'Física I', credits: 4, semester: 2, prereq: ['CAL-114'] },
      { code: 'OAE-202', name: 'Organización y Administración de Empresas', credits: 2, semester: 2, prereq: ['INF-102'] },
      { code: 'EDD-203', name: 'Estructura de Datos', credits: 3, semester: 2, prereq: ['INF-102', 'LOG-103'] },
      // Semestre III
      { code: 'ING-333', name: 'Inglés III', credits: 3, semester: 3, prereq: ['ING-223'] },
      { code: 'LAF-312', name: 'Laboratorio de Física I', credits: 2, semester: 3, prereq: ['FIS-214'] },
      { code: 'CAL-334', name: 'Cálculo III', credits: 4, semester: 3, prereq: ['CAL-224'] },
      { code: 'FIS-324', name: 'Física II', credits: 4, semester: 3, prereq: ['FIS-214'] },
      { code: 'MAT-302', name: 'Matemática Discreta', credits: 2, semester: 3, prereq: ['ALG-203'] },
      { code: 'BDD-304', name: 'Base de Datos', credits: 4, semester: 3, prereq: ['EDD-203'] },
      { code: 'TEC-303', name: 'Teoría Económica', credits: 3, semester: 3 , minCreditsRequired: 30},
      // Semestre IV
      { code: 'ING-443', name: 'Inglés IV', credits: 3, semester: 4, prereq: ['ING-333'] },
      { code: 'LAF-422', name: 'Laboratorio de Física II', credits: 2, semester: 4, prereq: ['LAF-312', 'FIS-324'] },
      { code: 'CAL-444', name: 'Cálculo IV', credits: 4, semester: 4, prereq: ['CAL-334'] },
      { code: 'FDR-403', name: 'Fundamentos de Redes', credits: 3, semester: 4, prereq: ['BDD-304'] },
      { code: 'TDG-414', name: 'Tecnología Digital I', credits: 4, semester: 4, prereq: ['LOG-103'] },
      { code: 'PRO-413', name: 'Programación I', credits: 3, semester: 4, prereq: ['EDD-203'] },
      { code: 'ADC-403', name: 'Arquitectura del Computador', credits: 3, semester: 4, prereq: ['EDD-203'] },
      // Semestre V
      { code: 'ING-553', name: 'Inglés V', credits: 3, semester: 5, prereq: ['ING-443'] },
      { code: 'LAD-502', name: 'Laboratorio de Datos', credits: 2, semester: 5, prereq: ['BDD-304'] },
      { code: 'SSC-502', name: 'Servicio Social Comunitario', credits: 2, semester: 5 , minCreditsRequired: 100},
      { code: 'EYP-503', name: 'Estadística y Probabilidad', credits: 3, semester: 5, prereq: ['CAL-334'] },
      { code: 'TDG-524', name: 'Tecnología Digital II', credits: 4, semester: 5, prereq: ['TDG-414'] },
      { code: 'PRO-523', name: 'Programación II', credits: 3, semester: 5, prereq: ['PRO-413'] },
      { code: 'SOP-513', name: 'Sistemas Operativos I', credits: 3, semester: 5, prereq: ['ADC-403'] },
      { code: 'RYT-502', name: 'Seminario de Redes y Telecomunicaciones', credits: 2, semester: 5, mention: 'Redes y Telecomunicaciones', prereq: ['FDR-403'], minCreditsRequired: 80 },
      { code: 'GDT-502', name: 'Seminario de Gestión de Datos', credits: 2, semester: 5, mention: 'Gestión de Datos', prereq: ['BDD-304'] },
      { code: 'SSI-502', name: 'Seminario de Seguridad Informática', credits: 2, semester: 5, mention: 'Seguridad Informática', prereq: ['BDD-304'] },
      { code: 'SAP-502', name: 'Seminario de Automatización de Procesos', credits: 2, semester: 5, mention: 'Automatización de Procesos', prereq: ['TDG-414'] },
      { code: 'OYP-502', name: 'Organización y Programación del Trabajo', credits: 2, semester: 5, type: SubjectType.ELECTIVE , minCreditsRequired: 70},
      { code: 'GRH-502', name: 'Gestión de Relaciones Humanas', credits: 2, semester: 5, type: SubjectType.ELECTIVE, minCreditsRequired: 70 },
      { code: 'TYD-502', name: 'Teorías y Técnicas de Decisión', credits: 2, semester: 5, type: SubjectType.ELECTIVE, minCreditsRequired: 70 },
      // Semestre VI
      { code: 'ING-663', name: 'Inglés VI', credits: 3, semester: 6, prereq: ['ING-553'] },
      { code: 'SOP-623', name: 'Sistemas Operativos II', credits: 3, semester: 6, prereq: ['SOP-513'] },
      { code: 'ISF-614', name: 'Ingeniería del Software I', credits: 4, semester: 6, prereq: ['PRO-523', 'SOP-513'] },
      { code: 'CAL-604', name: 'Cálculo Numérico', credits: 4, semester: 6, prereq: ['CAL-444'] },
      { code: 'PRO-633', name: 'Programación III', credits: 3, semester: 6, prereq: ['PRO-523'] },
      { code: 'MEI-612', name: 'Metodología de la Investigación I', credits: 2, semester: 6, prereq: ['TID-102'] , minCreditsRequired: 90},
      { code: 'RCB-613', name: 'Redes Cableadas I', credits: 3, semester: 6, mention: 'Redes y Telecomunicaciones', prereq: ['RYT-502'] },
      { code: 'TCS-603', name: 'Tecnología Cliente/Servidor', credits: 3, semester: 6, mention: 'Gestión de Datos', prereq: ['GDT-502'] },
      { code: 'ARD-603', name: 'Análisis y Reconocimiento de Delitos Informáticos', credits: 3, semester: 6, mention: 'Seguridad Informática', prereq: ['SSI-502'] },
      { code: 'PGC-603', name: 'Programación de Circuitos', credits: 3, semester: 6, mention: 'Automatización de Procesos', prereq: ['SAP-502'] },
      { code: 'RMM-602', name: 'Reparación y Mantenimiento de Micros', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['ADC-403', 'TDG-524'] },
      { code: 'DAC-602', name: 'Diseño Asistido por el Computador', credits: 2, semester: 6, type: SubjectType.ELECTIVE , minCreditsRequired: 90},
      // Semestre VII
      { code: 'ING-773', name: 'Inglés VII', credits: 3, semester: 7, prereq: ['ING-663'] },
      { code: 'IOP-703', name: 'Investigación de Operaciones', credits: 3, semester: 7, prereq: ['ALG-203', 'EYP-503'] , minCreditsRequired:100},
      { code: 'ISF-724', name: 'Ingeniería de Software II', credits: 4, semester: 7, prereq: ['ISF-614'] },
      { code: 'SDS-703', name: 'Sistemas de Señales', credits: 3, semester: 7, prereq: ['LAF-422', 'CAL-444'] },
      { code: 'PRW-703', name: 'Programación Web', credits: 3, semester: 7, prereq: ['PRO-633'] },
      { code: 'MEI-722', name: 'Metodología de la Investigación II', credits: 2, semester: 7, prereq: ['MEI-612'] },
      { code: 'RCB-723', name: 'Redes Cableadas II', credits: 3, semester: 7, mention: 'Redes y Telecomunicaciones', prereq: ['RCB-613'] },
      { code: 'SGD-703', name: 'Seguridad de Datos', credits: 3, semester: 7, mention: 'Gestión de Datos', prereq: ['TCS-603'] },
      { code: 'SIN-703', name: 'Seguridad Informática', credits: 3, semester: 7, mention: 'Seguridad Informática', prereq: ['ARD-603'] },
      { code: 'ELT-703', name: 'Electrónica', credits: 3, semester: 7, mention: 'Automatización de Procesos', prereq: ['PGC-603'] },
      { code: 'ARH-702', name: 'Administración de Recursos Humanos', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['OYP-502', 'GRH-502'], minCreditsRequired: 100 },
      { code: 'TGR-702', name: 'Técnicas Gerenciales', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['OYP-502', 'TYD-502'] },
      { code: 'SAU-702', name: 'Sistemas Automatizados', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['ISF-614'] },
      // Semestre VIII
      { code: 'IEN-803', name: 'Ingeniería Económica', credits: 3, semester: 8, prereq: ['TEC-303'] ,minCreditsRequired: 120},
      { code: 'FDD-802', name: 'Fundamentos del Derecho', credits: 2, semester: 8 , minCreditsRequired:120},
      { code: 'TRD-814', name: 'Transmisión de Datos I', credits: 4, semester: 8, prereq: ['SDS-703'] },
      { code: 'CTB-803', name: 'Contabilidad General', credits: 3, semester: 8 , minCreditsRequired: 100},
      { code: 'PRE-803', name: 'Programación Emergente', credits: 3, semester: 8, prereq: ['PRW-703'] },
      { code: 'FEP-803', name: 'Formulación y Evaluación de Proyectos de Ingeniería', credits: 3, semester: 8, prereq: ['ISF-724', 'MEI-722'] },
      { code: 'RIB-813', name: 'Redes Inalámbricas I', credits: 3, semester: 8, mention: 'Redes y Telecomunicaciones', prereq: ['RCB-723'] },
      { code: 'ABD-813', name: 'Administración de Base de Datos I', credits: 3, semester: 8, mention: 'Gestión de Datos', prereq: ['SGD-703'] },
      { code: 'CRP-803', name: 'Criptografía', credits: 3, semester: 8, mention: 'Seguridad Informática', prereq: ['SIN-703'] },
      { code: 'MET-803', name: 'Mecatrónica', credits: 3, semester: 8, mention: 'Automatización de Procesos', prereq: ['ELT-703'] },
      { code: 'SAM-802', name: 'Seguridad Ambiental y Medio Ambiente', credits: 2, semester: 8, type: SubjectType.ELECTIVE, prereq: ['ARH-702'] },
      { code: 'PRD-802', name: 'Producción', credits: 2, semester: 8, type: SubjectType.ELECTIVE, prereq: ['EYP-503', 'IOP-703'], minCreditsRequired: 130 },
      { code: 'MAD-802', name: 'Modelos Administrativos', credits: 2, semester: 8, type: SubjectType.ELECTIVE, prereq: ['OYP-502', 'ARH-702'] },
      // Semestre IX
      { code: 'AUS-904', name: 'Auditoría de Sistemas', credits: 4, semester: 9, prereq: ['ISF-724'] },
      { code: 'ETP-902', name: 'Ética Profesional', credits: 2, semester: 9, minCreditsRequired: 153 },
      { code: 'TEL-903', name: 'Transacciones Electrónicas', credits: 3, semester: 9, prereq: ['TRD-814', 'FDD-802'] },
      { code: 'TRD-924', name: 'Transmisión de Datos II', credits: 4, semester: 9, prereq: ['TRD-814'] },
      { code: 'PRO-903', name: 'Programación Multimedia', credits: 3, semester: 9, prereq: ['PRE-803'] },
      { code: 'STG-903', name: 'Seminario de Trabajo de Grado', credits: 3, semester: 9, prereq: ['FEP-803'] },
      { code: 'RIB-923', name: 'Redes Inalámbricas II', credits: 3, semester: 9, mention: 'Redes y Telecomunicaciones', prereq: ['RIB-813'] },
      { code: 'ABD-923', name: 'Administración de Base de Datos II', credits: 3, semester: 9, mention: 'Gestión de Datos', prereq: ['ABD-813'] },
      { code: 'AFO-903', name: 'Análisis Forense', credits: 3, semester: 9, mention: 'Seguridad Informática', prereq: ['CRP-803'] },
      { code: 'CPI-903', name: 'Control de Procesos Industriales', credits: 3, semester: 9, mention: 'Automatización de Procesos', prereq: ['MET-803'] },
      { code: 'RPV-902', name: 'VPN Redes Privadas Virtuales', credits: 2, semester: 9, type: SubjectType.ELECTIVE, prereq: ['RIB-813', 'ABD-813', 'CRP-803'] },
      { code: 'DCM-902', name: 'Diseño y Control de Modelos', credits: 2, semester: 9, type: SubjectType.ELECTIVE, prereq: ['EYP-503', 'IOP-703'] },
      { code: 'CEP-902', name: 'Control Estadístico de Procesos', credits: 2, semester: 9, type: SubjectType.ELECTIVE, prereq: ['EYP-503', 'IOP-703'] },
      { code: 'TLP-902', name: 'Teoría de Lenguajes de Programación', credits: 2, semester: 9, type: SubjectType.ELECTIVE , minCreditsRequired: 158},
      // Semestre X
      { code: 'PAP-10020', name: 'Pasantías Profesionales', credits: 20, semester: 10, minCreditsRequired: 205 },
    ],
  },

  // =========================================================================
  // 2. INGENIERÍA MARÍTIMA (INGM)
  // =========================================================================
  {
    code: 'INGM',
    name: 'Ingeniería Marítima',
    totalCredits: 198,
    mentions: ['Operaciones', 'Instalaciones Marinas', 'Electrotecnia Marina'],
    subjects: [
      // Semestre I
      { code: 'PEN-102', name: 'Desarrollo de Habilidades de Pensamiento', credits: 2, semester: 1 },
      { code: 'INF102', name: 'Informática Básica', credits: 2, semester: 1, mention: 'Electrotecnia Marina' },
      { code: 'GEO-104', name: 'Geometría', credits: 4, semester: 1 },
      { code: 'CAL-114', name: 'Cálculo I', credits: 4, semester: 1 },
      { code: 'QUI-113', name: 'Química I', credits: 3, semester: 1 },
      { code: 'ING-113', name: 'Inglés I', credits: 3, semester: 1 },
      { code: 'LEN-113', name: 'Lenguaje y Comunicación I', credits: 3, semester: 1 },
      { code: 'FTB-102', name: 'Fundamentos Teóricos del Buque', credits: 2, semester: 1 },
      { code: 'DPT-102', name: 'Deporte', credits: 2, semester: 1 },
      // Semestre II
      { code: 'CAL-224', name: 'Cálculo II', credits: 4, semester: 2, prereq: ['CAL-114'] },
      { code: 'QUI-223', name: 'Química II', credits: 3, semester: 2, prereq: ['QUI-113'] },
      { code: 'ING-223', name: 'Inglés II', credits: 3, semester: 2, prereq: ['ING-113'] },
      { code: 'LEN-223', name: 'Lenguaje y Comunicación II', credits: 3, semester: 2, prereq: ['LEN-113'] },
      { code: 'MEI-212', name: 'Metodología de la Investigación I', credits: 2, semester: 2, prereq: ['LEN-113'] },
      { code: 'FIS-214', name: 'Física I', credits: 4, semester: 2, prereq: ['CAL-114'] },
      { code: 'GED-203', name: 'Geometría Descriptiva', credits: 3, semester: 2, prereq: ['FTB-102', 'GEO-104'] },
      { code: 'PSE202', name: 'Procedimientos de Seguridad y Emergencia Marinos', credits: 2, semester: 2, mention: 'Electrotecnia Marina', prereq: ['FTB-102'] },
      { code: 'A01', name: 'Gestión Ambiental', credits: 2, semester: 2, type: SubjectType.ELECTIVE },
      { code: 'A02', name: 'Contaminación Ambiental Acuática', credits: 2, semester: 2, type: SubjectType.ELECTIVE },
      { code: 'A03', name: 'Seminario: El Ser Humano y El Mar', credits: 2, semester: 2, type: SubjectType.ELECTIVE },
      // Semestre III
      { code: 'CAL-334', name: 'Cálculo III', credits: 4, semester: 3, prereq: ['CAL-224', 'GEO-104'] },
      { code: 'LAQ-302', name: 'Laboratorio de Química', credits: 2, semester: 3, prereq: ['QUI-223'] },
      { code: 'ING-333', name: 'Inglés III', credits: 3, semester: 3, prereq: ['ING-223'] },
      { code: 'MEI-322', name: 'Metodología de la Investigación II', credits: 2, semester: 3, prereq: ['MEI-212'] },
      { code: 'FIS-324', name: 'Física II', credits: 4, semester: 3, prereq: ['FIS-214'] },
      { code: 'LAF-312', name: 'Laboratorio de Física I', credits: 2, semester: 3, prereq: ['FIS-214'] },
      { code: 'DMA-302', name: 'Dibujo Marítimo Aplicado', credits: 2, semester: 3, prereq: ['FTB-102', 'GED-203'] },
      { code: 'S01', name: 'Desarrollo Social', credits: 2, semester: 3, type: SubjectType.ELECTIVE, prereq: ['MEI-212'] },
      { code: 'S02', name: 'Problemática Social Contemporánea', credits: 2, semester: 3, type: SubjectType.ELECTIVE, prereq: ['MEI-212'] },
      { code: 'ELI304', name: 'Electricidad Básica', credits: 4, semester: 3, mention: 'Electrotecnia Marina', prereq: ['CAL-224', 'PSE202'] },
      { code: 'ELO304', name: 'Electrónica Básica', credits: 4, semester: 3, mention: 'Electrotecnia Marina', prereq: ['CAL-224', 'PSE202'] },
      { code: 'SIS302', name: 'Sistema Digital', credits: 2, semester: 3, mention: 'Electrotecnia Marina', prereq: ['CAL-224'] },
      // Semestre IV
      { code: 'CAL-444', name: 'Cálculo IV', credits: 4, semester: 4, prereq: ['CAL-334'] },
      { code: 'MSO-403', name: 'Mecánica de los Sólidos', credits: 3, semester: 4, prereq: ['FIS-324', 'CAL-334'] },
      { code: 'ING-443', name: 'Inglés IV', credits: 3, semester: 4, prereq: ['ING-333'] },
      { code: 'LAF-422', name: 'Laboratorio de Física II', credits: 2, semester: 4, prereq: ['FIS-324', 'LAF-312'] },
      { code: 'LIM-412', name: 'Laboratorio de Ingeniería Marítima I', credits: 2, semester: 4, prereq: ['FIS-324'] },
      { code: 'INF-412', name: 'Informática I', credits: 2, semester: 4, prereq: ['CAL-224'] },
      { code: 'CMA-403', name: 'Ciencias de los Materiales', credits: 3, semester: 4, prereq: ['FIS-324', 'QUI-223'] },
      { code: 'TER-403', name: 'Termodinámica', credits: 3, semester: 4, mention: 'Instalaciones Marinas', prereq: ['FIS-324'] },
      { code: 'S1', name: 'Combate contra Incendios', credits: 1, semester: 4, mention: 'Operaciones' },
      { code: 'S2', name: 'Primeros Auxilios Básicos', credits: 1, semester: 4, mention: 'Operaciones' },
      { code: 'TEL402', name: 'Tecnología de los Materiales Eléctricos', credits: 2, semester: 4, mention: 'Electrotecnia Marina', prereq: ['LAQ-302', 'ELI304'] },
      { code: 'INF402', name: 'Informática Aplicada', credits: 2, semester: 4, mention: 'Electrotecnia Marina', prereq: ['INF102', 'SIS302'] },
      { code: 'INS412', name: 'Instrumentos de Medición I', credits: 2, semester: 4, mention: 'Electrotecnia Marina', prereq: ['ELI304', 'ELO304', 'PSE202'] },
      { code: 'SEG402', name: 'Seguridad Industrial', credits: 2, semester: 4, mention: 'Electrotecnia Marina', prereq: ['PSE202'] },
      // Semestre V
      { code: 'CAL-554', name: 'Cálculo V', credits: 4, semester: 5, prereq: ['CAL-444'] },
      { code: 'ING-553', name: 'Inglés V', credits: 3, semester: 5, prereq: ['ING-443'] },
      { code: 'INF-522', name: 'Informática II', credits: 2, semester: 5, prereq: ['INF-412'] },
      { code: 'ACB-503', name: 'Arquitectura y Construcción de Buques', credits: 3, semester: 5, prereq: ['DMA-302', 'MSO-403'] },
      { code: 'EYP-503', name: 'Estadística y Probabilidad', credits: 3, semester: 5, prereq: ['CAL-334'] },
      { code: 'LIM-522', name: 'Laboratorio de Ingeniería Marítima II', credits: 2, semester: 5, prereq: ['LIM-412'] },
      { code: 'SSC-503', name: 'Servicio Social Comunitario', credits: 3, semester: 5 },
      { code: 'FLU-513', name: 'Mecánica de los Fluidos I', credits: 3, semester: 5, mention: 'Instalaciones Marinas', prereq: ['TER-403'] },
      { code: 'MET-504', name: 'Meteorología y Oceanografía', credits: 4, semester: 5, mention: 'Operaciones', prereq: ['FIS-324'] },
      { code: 'S3', name: 'Seguridad y Responsabilidad Social', credits: 1, semester: 5, mention: 'Operaciones', prereq: ['S1', 'S2'] },
      { code: 'S4', name: 'Supervivencia en el Mar', credits: 1, semester: 5, mention: 'Operaciones', prereq: ['S1', 'S2'] },
      { code: 'DYP502', name: 'Diagramación de Planos Eléctricos y Electrónicos', credits: 2, semester: 5, mention: 'Electrotecnia Marina', prereq: ['ELI304', 'ELO304', 'DMA-302'] },
      { code: 'LAB512', name: 'Laboratorio de Electricidad I', credits: 2, semester: 5, mention: 'Electrotecnia Marina', prereq: ['ELI304'] },
      { code: 'LAE512', name: 'Laboratorio de Electrónica I', credits: 2, semester: 5, mention: 'Electrotecnia Marina', prereq: ['ELO304'] },
      { code: 'ELP503', name: 'Electricidad de Potencia', credits: 3, semester: 5, mention: 'Electrotecnia Marina', prereq: ['ELI304', 'INS412'] },
      { code: 'ETP503', name: 'Electrónica de Potencia', credits: 3, semester: 5, mention: 'Electrotecnia Marina', prereq: ['ELO304', 'INS412'] },
      // Semestre VI
      { code: 'LEG-612', name: 'Legislación Marítima I', credits: 2, semester: 6, prereq: ['MEI-212'] },
      { code: 'EST-602', name: 'Estabilidad del Buque', credits: 2, semester: 6, prereq: ['ACB-503'] },
      { code: 'ING-663', name: 'Inglés VI', credits: 3, semester: 6, prereq: ['ING-553'] },
      { code: 'G01', name: 'Técnicas Gerenciales', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['MEI-322'] },
      { code: 'G02', name: 'Gerencia Logística', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['EYP-503'] },
      { code: 'G03', name: 'Organización y Administración de Empresas', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['MEI-322'] },
      { code: 'G04', name: 'Métodos Numéricos', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['MEI-212', 'CAL-554'] },
      { code: 'ELE-613', name: 'Electrotecnia Marina I', credits: 3, semester: 6, mention: 'Instalaciones Marinas', prereq: ['DMA-302', 'FIS-324'] },
      { code: 'FLU-623', name: 'Mecánica de los Fluidos II', credits: 3, semester: 6, mention: 'Instalaciones Marinas', prereq: ['FLU-513'] },
      { code: 'LIM-633', name: 'Laboratorio de Ingeniería Marítima III', credits: 3, semester: 6, mention: 'Instalaciones Marinas', prereq: ['LIM-522'] },
      { code: 'AUX-613', name: 'Sistema de Máquinas Auxiliares I', credits: 3, semester: 6, mention: 'Instalaciones Marinas', prereq: ['DMA-302', 'TER-403', 'CMA-403'] },
      { code: 'MAN-604', name: 'Manejo y Estiba de la Carga', credits: 4, semester: 6, mention: 'Operaciones', prereq: ['ACB-503'] },
      { code: 'ELE-603', name: 'Electrotecnia Marina', credits: 3, semester: 6, mention: 'Operaciones', prereq: ['DMA-302', 'FIS-324'] },
      { code: 'NCE-613', name: 'Navegación Costera y Estima I', credits: 3, semester: 6, mention: 'Operaciones', prereq: ['ACB-503'] },
      { code: 'MEM-603', name: 'Máquinas y Equipos Marinos', credits: 3, semester: 6, mention: 'Operaciones', prereq: ['DMA-302', 'LIM-522'] },
      { code: 'MBU-602', name: 'Mantenimiento de Buques', credits: 2, semester: 6, mention: 'Operaciones', prereq: ['DMA-302', 'MSO-403'] },
      { code: 'S5', name: 'Familiarización con Buque Tanque', credits: 1, semester: 6, mention: 'Operaciones', prereq: ['S3', 'S4'] },
      { code: 'LAB622', name: 'Laboratorio de Electricidad II', credits: 2, semester: 6, mention: 'Electrotecnia Marina', prereq: ['LAB512'] },
      { code: 'INS622', name: 'Instrumentos de Medición II', credits: 2, semester: 6, mention: 'Electrotecnia Marina', prereq: ['INS412'] },
      { code: 'LAE622', name: 'Laboratorio de Electrónica II', credits: 2, semester: 6, mention: 'Electrotecnia Marina', prereq: ['LAE512'] },
      { code: 'COM603', name: 'Comunicaciones Electrónicas', credits: 3, semester: 6, mention: 'Electrotecnia Marina', prereq: ['CAL-554', 'LAE512', 'ETP503'] },
      { code: 'EQM612', name: 'Equipos Marinos I', credits: 2, semester: 6, mention: 'Electrotecnia Marina', prereq: ['SEG402', 'INS412'] },
      // Semestre VII
      { code: 'ING-773', name: 'Inglés VII', credits: 3, semester: 7, prereq: ['ING-663'] },
      { code: 'LEG-723', name: 'Legislación Marítima II', credits: 3, semester: 7, prereq: ['LEG-612'] },
      { code: 'AEI-712', name: 'Automatismo e Instrumentación I', credits: 2, semester: 7, mention: 'Instalaciones Marinas', prereq: ['ELE-613'] },
      { code: 'AUX-724', name: 'Sistemas de Máquinas Auxiliares II', credits: 4, semester: 7, mention: 'Instalaciones Marinas', prereq: ['AUX-613'] },
      { code: 'ELE-723', name: 'Electrotecnia Marina II', credits: 3, semester: 7, mention: 'Instalaciones Marinas', prereq: ['ELE-613'] },
      { code: 'LIM-743', name: 'Laboratorio de Ingeniería Marítima IV', credits: 3, semester: 7, mention: 'Instalaciones Marinas', prereq: ['LIM-633'] },
      { code: 'NAV-702', name: 'Navegación', credits: 2, semester: 7, mention: 'Instalaciones Marinas', prereq: ['ACB-503'] },
      { code: 'EST-714', name: 'Estabilidad del Buque I', credits: 4, semester: 7, mention: 'Operaciones', prereq: ['MAN-604'] },
      { code: 'AEI-702', name: 'Automatismo e Instrumentación', credits: 2, semester: 7, mention: 'Operaciones', prereq: ['ELE-603'] },
      { code: 'NCE-723', name: 'Navegación Costera y Estima II', credits: 3, semester: 7, mention: 'Operaciones', prereq: ['NCE-613'] },
      { code: 'AST-704', name: 'Navegación Astronómica', credits: 4, semester: 7, mention: 'Operaciones', prereq: ['CAL-224', 'NCE-613'] },
      { code: 'IOP-703', name: 'Investigación de Operaciones', credits: 3, semester: 7, mention: 'Operaciones', prereq: ['EYP-503'] },
      { code: 'FEP-703', name: 'Formulación y Evaluación de Proyectos de Ing. Marina', credits: 3, semester: 7, mention: 'Operaciones', prereq: ['EYP-503'] },
      { code: 'S7', name: 'Suficiencia en Manejo de Embarcaciones de Supervivencia', credits: 1, semester: 7, mention: 'Operaciones', prereq: ['S5'] },
      { code: 'S8', name: 'Suficiencia en Manejo de Embarcaciones de Rescate Rápido', credits: 1, semester: 7, mention: 'Operaciones', prereq: ['S5'] },
      { code: 'SIA703', name: 'Sistemas Automatizados', credits: 3, semester: 7, mention: 'Electrotecnia Marina', prereq: ['SIS302', 'ELP503', 'ETP503'] },
      { code: 'LAC702', name: 'Laboratorio de Comunicaciones', credits: 2, semester: 7, mention: 'Electrotecnia Marina', prereq: ['COM603'] },
      { code: 'SGE703', name: 'Sistemas de Generación Eléctrica', credits: 3, semester: 7, mention: 'Electrotecnia Marina', prereq: ['ELP503'] },
      { code: 'EQM722', name: 'Equipos Marinos II', credits: 2, semester: 7, mention: 'Electrotecnia Marina', prereq: ['EQM612'] },
      { code: 'TEQ703', name: 'Taller de Equipos', credits: 3, semester: 7, mention: 'Electrotecnia Marina', prereq: ['LAB622', 'LAE622', 'INS622'] },
      // Semestre VIII
      { code: 'SMA-803', name: 'Seguridad Marítima', credits: 3, semester: 8, prereq: ['LEG-723'] },
      { code: 'STG-802', name: 'Seminario de Trabajo de Grado', credits: 2, semester: 8, prereq: ['MEI-322'] },
      { code: 'FEP-803', name: 'Formulación y Evaluación de Proyectos de Ing. Marina', credits: 3, semester: 8, mention: 'Instalaciones Marinas', prereq: ['EYP-503'] },
      { code: 'AEI-823', name: 'Automatismo e Instrumentación II', credits: 3, semester: 8, mention: 'Instalaciones Marinas', prereq: ['AEI-712'] },
      { code: 'REF-802', name: 'Refrigeración', credits: 2, semester: 8, mention: 'Instalaciones Marinas', prereq: ['FLU-623'] },
      { code: 'CAL-803', name: 'Calderas', credits: 3, semester: 8, mention: 'Instalaciones Marinas', prereq: ['FLU-623'] },
      { code: 'PRO-805', name: 'Sistemas de Máquinas Propulsoras', credits: 5, semester: 8, mention: 'Instalaciones Marinas', prereq: ['AUX-724', 'LIM-743'] },
      { code: 'MIM-803', name: 'Mantenimiento de Instalaciones Marinas', credits: 3, semester: 8, mention: 'Instalaciones Marinas', prereq: ['AUX-724', 'LIM-743'] },
      { code: 'NEL-803', name: 'Navegación Electrónica', credits: 3, semester: 8, mention: 'Operaciones', prereq: ['NCE-613'] },
      { code: 'EST-824', name: 'Estabilidad del Buque II', credits: 4, semester: 8, mention: 'Operaciones', prereq: ['EST-714'] },
      { code: 'COM-803', name: 'Comunicaciones Marítimas', credits: 3, semester: 8, mention: 'Operaciones', prereq: ['ING-773'] },
      { code: 'MOB-803', name: 'Maniobras y Operaciones del Buque', credits: 3, semester: 8, mention: 'Operaciones', prereq: ['NCE-723'] },
      { code: 'S10', name: 'Técnicas Avanzadas contra Incendios', credits: 1, semester: 8, mention: 'Operaciones', prereq: ['S7', 'S8'] },
      { code: 'S15/S17', name: 'Ajuste y Ploteo de Radar / Manejo de Ayudas Aut. de Radar', credits: 2, semester: 8, mention: 'Operaciones', prereq: ['S7', 'S8'] },
      { code: 'S16', name: 'Sistema Mundial de Socorro y Seguridad Marítima', credits: 1, semester: 8, mention: 'Operaciones', prereq: ['S7', 'S8'] },
      { code: 'PLC803', name: 'Controladores Lógicos Programables', credits: 3, semester: 8, mention: 'Electrotecnia Marina', prereq: ['SIA703'] },
      { code: 'SER802', name: 'Sistemas Eléctricos de Equipos de Refrigeración', credits: 2, semester: 8, mention: 'Electrotecnia Marina', prereq: ['SIA703', 'TEQ703'] },
      { code: 'MEE803', name: 'Máquinas y Equipos Eléctricos', credits: 3, semester: 8, mention: 'Electrotecnia Marina', prereq: ['EQM722', 'SIA703'] },
      { code: 'NAV802', name: 'Navegación', credits: 2, semester: 8, mention: 'Electrotecnia Marina', prereq: ['EST-602'] },
      { code: 'PRO803', name: 'Sistemas Eléctricos de Máquinas Propulsoras', credits: 3, semester: 8, mention: 'Electrotecnia Marina', prereq: ['INS622', 'EQM722'] },
      { code: 'DSL804', name: 'Diseño y Ejecución de Soluciones Electrotécnicas', credits: 4, semester: 8, mention: 'Electrotecnia Marina', prereq: ['SGE703', 'EQM722', 'TEQ703'] },
      // Semestre IX y X
      { code: 'PPAB12', name: 'Pasantía Profesional a Bordo (12 Meses)', credits: 12, semester: 9 },
    ],
  },

  // =========================================================================
  // 3. INGENIERÍA AMBIENTAL (INGAMB)
  // =========================================================================
  {
    code: 'INGAMB',
    name: 'Ingeniería Ambiental',
    totalCredits: 210,
    mentions: [],
    subjects: [
      // Semestre I
      { code: 'LEN-112', name: 'Lenguaje y Comunicación I', credits: 2, semester: 1 },
      { code: 'ING-113', name: 'Inglés I', credits: 3, semester: 1 },
      { code: 'INF-112', name: 'Informática I', credits: 2, semester: 1 },
      { code: 'CAL-114', name: 'Cálculo I', credits: 4, semester: 1 },
      { code: 'QUI-113', name: 'Química I', credits: 3, semester: 1 },
      { code: 'BIO-102', name: 'Biología', credits: 2, semester: 1 },
      { code: 'PDM-102', name: 'Problemas del Desarrollo y Medio Ambiente', credits: 2, semester: 1 },
      { code: 'DPT-102', name: 'Deportes', credits: 2, semester: 1 },
      // Semestre II
      { code: 'LEN-222', name: 'Lenguaje y Comunicación II', credits: 2, semester: 2, prereq: ['LEN-112'] },
      { code: 'ING-223', name: 'Inglés II', credits: 3, semester: 2, prereq: ['ING-113'] },
      { code: 'INF-222', name: 'Informática II', credits: 2, semester: 2, prereq: ['INF-112'] },
      { code: 'CAL-224', name: 'Cálculo II', credits: 4, semester: 2, prereq: ['CAL-114'] },
      { code: 'QUI-224', name: 'Química II', credits: 4, semester: 2, prereq: ['QUI-113'] },
      { code: 'LAQ-212', name: 'Laboratorio de Química I', credits: 2, semester: 2, prereq: ['QUI-113'] },
      { code: 'FIS-214', name: 'Física I', credits: 4, semester: 2, prereq: ['CAL-114'] },
      { code: 'IIA-203', name: 'Introducción a la Ingeniería Ambiental', credits: 3, semester: 2, prereq: ['BIO-102', 'PDM-102'] },
      // Semestre III
      { code: 'ING-333', name: 'Inglés III', credits: 3, semester: 3, prereq: ['ING-223'] },
      { code: 'INF-333', name: 'Informática III', credits: 3, semester: 3, prereq: ['INF-222'] },
      { code: 'CAL-334', name: 'Cálculo III', credits: 4, semester: 3, prereq: ['CAL-224'] },
      { code: 'QUI-334', name: 'Química III', credits: 4, semester: 3, prereq: ['QUI-224'] },
      { code: 'LAQ-322', name: 'Laboratorio de Química II', credits: 2, semester: 3, prereq: ['QUI-224', 'LAQ-212'] },
      { code: 'FIS-324', name: 'Física II', credits: 4, semester: 3, prereq: ['CAL-224', 'FIS-214'] },
      { code: 'LAF-312', name: 'Laboratorio de Física I', credits: 2, semester: 3, prereq: ['FIS-214'] },
      { code: 'HYM-302', name: 'El Hombre y el Mar', credits: 2, semester: 3, prereq: ['BIO-102'] },
      // Semestre IV
      { code: 'ING-443', name: 'Inglés IV', credits: 3, semester: 4, prereq: ['ING-333'] },
      { code: 'INF-443', name: 'Informática IV', credits: 3, semester: 4, prereq: ['INF-333'] },
      { code: 'CAL-444', name: 'Cálculo IV', credits: 4, semester: 4, prereq: ['CAL-334'] },
      { code: 'EST-412', name: 'Estadística I', credits: 2, semester: 4, prereq: ['CAL-224'] },
      { code: 'QUA-403', name: 'Química Ambiental', credits: 3, semester: 4, prereq: ['QUI-334'] },
      { code: 'LAQ-432', name: 'Laboratorio de Química III', credits: 2, semester: 4, prereq: ['QUI-334', 'LAQ-322'] },
      { code: 'LAF-422', name: 'Laboratorio de Física II', credits: 2, semester: 4, prereq: ['FIS-324', 'LAF-312'] },
      { code: 'SMC-403', name: 'Sistemas Ambientales Marino Costeros', credits: 3, semester: 4, prereq: ['IIA-203', 'HYM-302'] },
      // Semestre V
      { code: 'ING-553', name: 'Inglés V', credits: 3, semester: 5, prereq: ['ING-443'] },
      { code: 'ECO-502', name: 'Ecología', credits: 2, semester: 5, prereq: ['SMC-403'] },
      { code: 'CAL-554', name: 'Cálculo V', credits: 4, semester: 5, prereq: ['CAL-444'] },
      { code: 'EST-522', name: 'Estadística II', credits: 2, semester: 5, prereq: ['EST-412'] },
      { code: 'LAQ-502', name: 'Laboratorio de Química Ambiental', credits: 2, semester: 5, prereq: ['QUA-403', 'LAQ-432'] },
      { code: 'HID-503', name: 'Hidrología', credits: 3, semester: 5, prereq: ['LAQ-432', 'LAF-422'] },
      { code: 'MEI-512', name: 'Metodología de la Investigación I', credits: 2, semester: 5 },
      { code: 'SSC-504', name: 'Servicio Social Comunitario Obligatorio', credits: 4, semester: 5 },
      // Semestre VI
      { code: 'ING-663', name: 'Inglés VI', credits: 3, semester: 6, prereq: ['ING-553'] },
      { code: 'COH-603', name: 'Contaminación Hídrica', credits: 3, semester: 6, prereq: ['LAQ-502', 'HID-503'] },
      { code: 'RSP-603', name: 'Residuos Sólidos y Peligrosos', credits: 3, semester: 6, prereq: ['LAQ-502'] },
      { code: 'MEI-622', name: 'Metodología de la Investigación II', credits: 2, semester: 6, prereq: ['EST-522', 'MEI-512'] },
      { code: 'PAMC-603', name: 'Problemática Ambiental Marino Costera', credits: 3, semester: 6, prereq: ['IIA-203', 'ECO-502'] },
      { code: 'MIA-603', name: 'Microbiología Ambiental', credits: 3, semester: 6, prereq: ['BIO-102', 'QUI-334', 'LAQ-502'] },
      { code: 'CSA-603', name: 'Ciencias de la Atmósfera', credits: 3, semester: 6, prereq: ['LAQ-502', 'LAF-422'] },
      { code: 'FCS-603', name: 'Fundamentos de la Ciencia del Suelo', credits: 3, semester: 6, prereq: ['LAQ-432', 'LAF-422', 'ECO-502'] },
      { code: 'ECH-001', name: 'Organización de Programación del Trabajo', credits: 1, semester: 6, type: SubjectType.ELECTIVE },
      { code: 'ECH-002', name: 'Relaciones Humanas', credits: 1, semester: 6, type: SubjectType.ELECTIVE },
      { code: 'ECH-003', name: 'Trabajo en Equipo y Liderazgo', credits: 1, semester: 6, type: SubjectType.ELECTIVE },
      // Semestre VII
      { code: 'ING-773', name: 'Inglés VII', credits: 3, semester: 7, prereq: ['ING-663'] },
      { code: 'COA-703', name: 'Contaminación Atmosférica', credits: 3, semester: 7, prereq: ['LAQ-502', 'CSA-603'] },
      { code: 'GEA-713', name: 'Gestión Ambiental I', credits: 3, semester: 7, prereq: ['COH-603', 'RSP-603'] },
      { code: 'FEP-713', name: 'Formulación y Evaluación de Proyectos I', credits: 3, semester: 7, prereq: ['MEI-622'] },
      { code: 'IEP-702', name: 'Iniciación al Ejercicio Profesional', credits: 2, semester: 7, prereq: ['COH-603', 'RSP-603', 'PAMC-603'] },
      { code: 'EPI-703', name: 'Epidemiología', credits: 3, semester: 7, prereq: ['MIA-603'] },
      { code: 'PRI-703', name: 'Procesos Industriales', credits: 3, semester: 7, prereq: ['EST-522'] },
      // Semestre VIII
      { code: 'LIA-812', name: 'Laboratorio de Ingeniería Ambiental I', credits: 2, semester: 8, prereq: ['EST-522', 'COH-603', 'RSP-603', 'COA-703'] },
      { code: 'CCM-803', name: 'Control de la Contaminación Marino Costera', credits: 3, semester: 8, prereq: ['COH-603', 'SMC-403', 'PRI-703'] },
      { code: 'GEA-823', name: 'Gestión Ambiental II', credits: 3, semester: 8, prereq: ['GEA-713', 'IEP-702'] },
      { code: 'FEP-823', name: 'Formulación y Evaluación de Proyectos II', credits: 3, semester: 8, prereq: ['FEP-713'] },
      { code: 'ACR-804', name: 'Aprovechamiento y Conservación de Recursos Marinos', credits: 4, semester: 8, prereq: ['ECO-502', 'COH-603', 'MEI-622'] },
      { code: 'ECA-011', name: 'Energías Renovables y Limpias', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      { code: 'ECA-012', name: 'Evaluación de Riesgos Ambientales de Origen Antrópico y Naturales', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      { code: 'ECA-013', name: 'Radiactividad y Mineralogía Ambiental', credits: 3, semester: 8, type: SubjectType.ELECTIVE, prereq: ['FCS-603', 'HID-503'] },
      { code: 'ECA-014', name: 'Genética Ambiental', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      { code: 'ECA-015', name: 'Medio Ambiente del Interior', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      { code: 'ECA-016', name: 'Tecnologías Verdes', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      { code: 'ECA-017', name: 'Biotecnología Ambiental', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      { code: 'ECA-018', name: 'Geotécnica Ambiental y Estructuras Hidráulicas', credits: 3, semester: 8, type: SubjectType.ELECTIVE, prereq: ['FCS-603', 'HID-503'] },
      { code: 'ECA-019', name: 'Diseños de Plantas de Tratamientos de Aguas', credits: 3, semester: 8, type: SubjectType.ELECTIVE },
      // Semestre IX
      { code: 'LIA-922', name: 'Laboratorio de Ingeniería Ambiental II', credits: 2, semester: 9, prereq: ['LIA-812'] },
      { code: 'DIA-903', name: 'Diseño Ambiental', credits: 3, semester: 9, prereq: ['FEP-823', 'GEA-823'] },
      { code: 'STA-902', name: 'Seminario de Tópicos Ambientales', credits: 2, semester: 9 },
      { code: 'ETP-902', name: 'Ética Profesional', credits: 2, semester: 9 },
      { code: 'ECA-020', name: 'Medidas de Control, Mitigación y Restauración de Sistemas Ambientales', credits: 3, semester: 9, type: SubjectType.ELECTIVE, prereq: ['ECO-502', 'FEP-713', 'GEA-823'] },
      { code: 'ECA-021', name: 'Urbanismo Ecológico y Paisaje', credits: 3, semester: 9, type: SubjectType.ELECTIVE },
      { code: 'ECA-022', name: 'Recursos Botánicos y Restauración de la Cubierta Vegetal', credits: 3, semester: 9, type: SubjectType.ELECTIVE },
      { code: 'ECA-023', name: 'Sociología Ambiental Aplicada', credits: 3, semester: 9, type: SubjectType.ELECTIVE },
      { code: 'ECA-024', name: 'Economía Ambiental', credits: 3, semester: 9, type: SubjectType.ELECTIVE },
      { code: 'ECA-025', name: 'Medio Ambiente Virtual', credits: 3, semester: 9, type: SubjectType.ELECTIVE },
      { code: 'ECA-026', name: 'Protección Ambiental y Control de Residuos Industriales', credits: 3, semester: 9, type: SubjectType.ELECTIVE, prereq: ['ECO-502', 'FEP-713', 'GEA-823'] },
      { code: 'ECA-027', name: 'Contaminación Marina Avanzada', credits: 3, semester: 9, type: SubjectType.ELECTIVE, prereq: ['ACR-804', 'GEA-713'] },
      // Semestre X
      { code: 'PAP-19', name: 'Pasantía Profesional', credits: 19, semester: 10 },
    ],
  },

  // =========================================================================
  // 4. LICENCIATURA EN ADMINISTRACIÓN (ADM)
  // =========================================================================
  {
    code: 'ADM',
    name: 'Licenciatura en Administración',
    totalCredits: 154,
    mentions: ['Comercio Internacional', 'Transporte'],
    subjects: [
      // Semestre I
      { code: 'ING114', name: 'Inglés I', credits: 4, semester: 1 },
      { code: 'MAA114', name: 'Matemáticas Aplicadas a las Ciencias Sociales I', credits: 4, semester: 1 },
      { code: 'FUE102', name: 'Formación Universitaria: Ética y Cultura', credits: 2, semester: 1 },
      { code: 'CLR102', name: 'Comprensión Lectora y Redacción', credits: 2, semester: 1 },
      { code: 'TAD102', name: 'Teoría de la Administración', credits: 2, semester: 1 },
      { code: 'CON113', name: 'Contabilidad I', credits: 3, semester: 1 },
      { code: 'EFD102', name: 'Educación Física y Deporte', credits: 2, semester: 1 },
      // Semestre II
      { code: 'ING224', name: 'Inglés II', credits: 4, semester: 2, prereq: ['ING114'] },
      { code: 'MAA224', name: 'Matemáticas Aplicadas a las Ciencias Sociales II', credits: 4, semester: 2, prereq: ['MAA114'] },
      { code: 'IDE202', name: 'Introducción al Derecho', credits: 2, semester: 2, prereq: ['FUE102'] },
      { code: 'TID202', name: 'Técnica de Investigación Documental', credits: 2, semester: 2, prereq: ['CLR102'] },
      { code: 'OEM202', name: 'Organización Empresarial', credits: 2, semester: 2, prereq: ['TAD102'] },
      { code: 'AIN212', name: 'Aplicaciones a la Informática I', credits: 2, semester: 2 },
      { code: 'CON223', name: 'Contabilidad II', credits: 3, semester: 2, prereq: ['CON113'] },
      { code: 'MIC202', name: 'Microeconomía', credits: 2, semester: 2, prereq: ['MAA114'] },
      // Semestre III
      { code: 'ING334', name: 'Inglés III', credits: 4, semester: 3, prereq: ['ING224'] },
      { code: 'EOC302', name: 'Expresión Oral y Corporal', credits: 2, semester: 3, prereq: ['TID202'] },
      { code: 'AIN322', name: 'Aplicaciones a la Informática II', credits: 2, semester: 3, prereq: ['AIN212'] },
      { code: 'LME302', name: 'Legislación Mercantil', credits: 2, semester: 3, prereq: ['IDE202'] },
      { code: 'GEG302', name: 'Geografía Económica General', credits: 2, semester: 3, prereq: ['MIC202'] },
      { code: 'SOR302', name: 'Sociología de la Organización', credits: 2, semester: 3, prereq: ['OEM202'] },
      { code: 'SCI303', name: 'Sistemas de Costos Industriales', credits: 3, semester: 3, prereq: ['CON223'] },
      { code: 'MAC302', name: 'Macroeconomía', credits: 2, semester: 3, prereq: ['MIC202'] },
      // Semestre IV
      { code: 'IEA414', name: 'Inglés Específico para la Administración I', credits: 4, semester: 4, prereq: ['ING334'] },
      { code: 'MFI403', name: 'Matemáticas Financieras', credits: 3, semester: 4, prereq: ['SCI303'] },
      { code: 'EST413', name: 'Estadística I', credits: 3, semester: 4, prereq: ['MAA224'] },
      { code: 'ACS403', name: 'Administración de la Cadena de Suministro', credits: 3, semester: 4, prereq: ['SCI303'] },
      { code: 'MSO402', name: 'Marco Sociopolítico', credits: 2, semester: 4, prereq: ['GEG302'] },
      { code: 'FME402', name: 'Fundamentos de Mercadotecnia', credits: 2, semester: 4, prereq: ['SOR302'] },
      { code: 'CIN402', name: 'Comercio Internacional', credits: 2, semester: 4, prereq: ['MAC302'] },
      // Semestre V
      { code: 'IEA524', name: 'Inglés Específico para la Administración II', credits: 4, semester: 5, prereq: ['IEA414'] },
      { code: 'AFI503', name: 'Administración Financiera', credits: 3, semester: 5, prereq: ['MFI403'] },
      { code: 'EST523', name: 'Estadística II', credits: 3, semester: 5, prereq: ['EST413'] },
      { code: 'PAD502', name: 'Procesos Aduanales', credits: 2, semester: 5, prereq: ['ACS403'] },
      { code: 'SSC502', name: 'Servicio Social Comunitario', credits: 2, semester: 5 },
      { code: 'BTC502', name: 'Barreras Técnicas Comerciales', credits: 2, semester: 5, mention: 'Comercio Internacional' },
      { code: 'EIN502', name: 'Economía Internacional', credits: 2, semester: 5, mention: 'Comercio Internacional' },
      { code: 'STR502', name: 'Sistemas de Transporte', credits: 2, semester: 5, mention: 'Comercio Internacional' },
      { code: 'TMA502', name: 'Tráfico Marítimo', credits: 2, semester: 5, mention: 'Transporte' },
      { code: 'STM502', name: 'Sistema de Transporte Marítimo y Fluvial', credits: 2, semester: 5, mention: 'Transporte' },
      { code: 'LPC502', name: 'Legislación Portuaria y del Comercio Marítimo', credits: 2, semester: 5, mention: 'Transporte' },
      { code: 'GPR502', name: 'Gerencia de Producción', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      { code: 'GPE502', name: 'Gerencia de Planificación Estratégica', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      { code: 'RSE502', name: 'Responsabilidad Social de la Empresa', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      // Semestre VI
      { code: 'ISR603', name: 'Impuesto sobre la Renta (ISLR)', credits: 3, semester: 6, prereq: ['AFI503'] },
      { code: 'MCA603', name: 'Modelos Cuantitativos para la Administración', credits: 3, semester: 6, prereq: ['EST523'] },
      { code: 'CVA602', name: 'Clasificación y Valoración Aduanera', credits: 2, semester: 6, prereq: ['PAD502'] },
      { code: 'TEL602', name: 'Transacciones Electrónicas', credits: 2, semester: 6, prereq: ['AFI503'] },
      { code: 'PPE602', name: 'Política Petrolera', credits: 2, semester: 6, mention: 'Comercio Internacional', prereq: ['BTC502'] },
      { code: 'RLC602', name: 'Régimen Legal del Comercio Internacional', credits: 2, semester: 6, mention: 'Comercio Internacional', prereq: ['EIN502'] },
      { code: 'LCI602', name: 'Logística del Comercio Internacional', credits: 2, semester: 6, mention: 'Comercio Internacional', prereq: ['STR502'] },
      { code: 'MMP602', name: 'Manejo de Mercancías Peligrosas', credits: 2, semester: 6, mention: 'Transporte', prereq: ['TMA502'] },
      { code: 'STT602', name: 'Sistema de Transporte Terrestre', credits: 2, semester: 6, mention: 'Transporte', prereq: ['STM502'] },
      { code: 'LTT602', name: 'Legislación del Transporte Terrestre', credits: 2, semester: 6, mention: 'Transporte', prereq: ['LPC502'] },
      { code: 'GPR602', name: 'Gerencia de Proyectos', credits: 2, semester: 6, type: SubjectType.ELECTIVE },
      { code: 'GTI602', name: 'Gerencia de las TICs', credits: 2, semester: 6, type: SubjectType.ELECTIVE },
      { code: 'GTH602', name: 'Gerencia del Talento Humano', credits: 2, semester: 6, type: SubjectType.ELECTIVE },
      // Semestre VII
      { code: 'PPR703', name: 'Planificación Presupuestaria', credits: 3, semester: 7, prereq: ['ISR603'] },
      { code: 'MIN703', name: 'Métodos para la Investigación', credits: 3, semester: 7, prereq: ['MCA603'] },
      { code: 'DSA703', name: 'Diseño de Sistemas Administrativos', credits: 3, semester: 7, prereq: ['TEL602'] },
      { code: 'GAL702', name: 'Gestión de Almacenes', credits: 2, semester: 7, prereq: ['CVA602'] },
      { code: 'OTC702', name: 'Organización y Tratados Comerciales', credits: 2, semester: 7, mention: 'Comercio Internacional', prereq: ['PPE602'] },
      { code: 'CIM702', name: 'Convenios Internacionales Marítimos', credits: 2, semester: 7, mention: 'Comercio Internacional', prereq: ['RLC602'] },
      { code: 'EEC702', name: 'Empaque, Embalaje y Contenedorización', credits: 2, semester: 7, mention: 'Comercio Internacional', prereq: ['LCI602'] },
      { code: 'SHI702', name: 'Seguridad e Higiene Industrial', credits: 2, semester: 7, mention: 'Transporte', prereq: ['MMP602'] },
      { code: 'STA702', name: 'Sistema de Transporte Aéreo', credits: 2, semester: 7, mention: 'Transporte', prereq: ['STT602'] },
      { code: 'LAC702', name: 'Legislación de la Aeronáutica Civil', credits: 2, semester: 7, mention: 'Transporte', prereq: ['LTT602'] },
      { code: 'GPO702', name: 'Gerencia Portuaria', credits: 2, semester: 7, type: SubjectType.ELECTIVE },
      { code: 'GFL702', name: 'Gerencia de Fletamento', credits: 2, semester: 7, type: SubjectType.ELECTIVE },
      { code: 'DPR702', name: 'Deontología de la Profesión', credits: 2, semester: 7, type: SubjectType.ELECTIVE },
      // Semestre VIII
      { code: 'PPR814', name: 'Pasantías Profesionales', credits: 14, semester: 8 },
      { code: 'SPP803', name: 'Seminario de Pasantías Profesionales', credits: 3, semester: 8 },
    ],
  },

  // =========================================================================
  // 5. LICENCIATURA EN TURISMO (TUR)
  // =========================================================================
  {
    code: 'TUR',
    name: 'Licenciatura en Turismo',
    totalCredits: 134,
    mentions: [],
    subjects: [
      // Semestre I
      { code: 'ING114', name: 'Inglés I', credits: 4, semester: 1 },
      { code: 'MAA114', name: 'Matemática Aplicada a las Ciencias Sociales', credits: 4, semester: 1 },
      { code: 'FUE102', name: 'Formación Universitaria: Ética y Cultura', credits: 2, semester: 1 },
      { code: 'CLR102', name: 'Comprensión Lectora y Redacción', credits: 2, semester: 1 },
      { code: 'ITU102', name: 'Introducción al Turismo', credits: 2, semester: 1 },
      { code: 'CON113', name: 'Contabilidad I', credits: 3, semester: 1 },
      { code: 'EFD102', name: 'Educación Física y Deporte', credits: 2, semester: 1 },
      // Semestre II
      { code: 'ING224', name: 'Inglés II', credits: 4, semester: 2, prereq: ['ING114'] },
      { code: 'TID202', name: 'Técnica de Investigación Documental', credits: 2, semester: 2, prereq: ['CLR102'] },
      { code: 'IAD202', name: 'Introducción al Derecho', credits: 2, semester: 2, prereq: ['FUE102'] },
      { code: 'AIN212', name: 'Aplicación a la Informática I', credits: 2, semester: 2 },
      { code: 'AOE202', name: 'Administración y Organización de Empresas Turísticas', credits: 2, semester: 2, prereq: ['ITU102'] },
      { code: 'CON223', name: 'Contabilidad II', credits: 3, semester: 2, prereq: ['CON113'] },
      { code: 'EHM202', name: 'El Hombre y el Mar', credits: 2, semester: 2, prereq: ['FUE102'] },
      // Semestre III
      { code: 'ING334', name: 'Inglés III', credits: 4, semester: 3, prereq: ['ING224'] },
      { code: 'LTD302', name: 'Liderazgo y Toma de Decisiones', credits: 2, semester: 3, prereq: ['AOE202'] },
      { code: 'EOC302', name: 'Expresión Oral y Corporal', credits: 2, semester: 3, prereq: ['TID202'] },
      { code: 'AIN322', name: 'Aplicación a la Informática II', credits: 2, semester: 3, prereq: ['AIN212'] },
      { code: 'EST303', name: 'Estadística', credits: 3, semester: 3, prereq: ['MAA114'] },
      { code: 'GTU302', name: 'Geografía Turística', credits: 2, semester: 3, prereq: ['EHM202'] },
      { code: 'LTU312', name: 'Legislación Turística I', credits: 2, semester: 3 },
      { code: 'IEC302', name: 'Introducción a la Economía', credits: 2, semester: 3, prereq: ['CON223'] },
      // Semestre IV
      { code: 'IET414', name: 'Inglés Específico para Turismo I', credits: 4, semester: 4, prereq: ['ING334'] },
      { code: 'COT412', name: 'Comercialización Turística', credits: 2, semester: 4, prereq: ['IEC302'] },
      { code: 'PST403', name: 'Presupuesto para Servicios Turísticos', credits: 3, semester: 4, prereq: ['CON223'] },
      { code: 'PCU412', name: 'Patrimonio Cultural I', credits: 2, semester: 4, prereq: ['GTU302'] },
      { code: 'CTU412', name: 'Circuito Turístico I', credits: 2, semester: 4, prereq: ['GTU302'] },
      { code: 'LTU422', name: 'Legislación Turística II', credits: 2, semester: 4, prereq: ['LTU312'] },
      { code: 'GHO402', name: 'Gestión Hotelera', credits: 2, semester: 4, prereq: ['AOE202'] },
      // Semestre V
      { code: 'IET524', name: 'Inglés Específico para Turismo II', credits: 4, semester: 5, prereq: ['IET414'] },
      { code: 'MIN502', name: 'Métodos para la Investigación', credits: 2, semester: 5, prereq: ['EST303'] },
      { code: 'PCU522', name: 'Patrimonio Cultural II', credits: 2, semester: 5, prereq: ['PCU412'] },
      { code: 'SSC502', name: 'Servicio Social Comunitario', credits: 2, semester: 5 },
      { code: 'PMT502', name: 'Publicidad y Marketing Turístico', credits: 2, semester: 5, prereq: ['CTU412'] },
      { code: 'CTU522', name: 'Circuito Turístico II', credits: 2, semester: 5, prereq: ['CTU412'] },
      { code: 'GPE502', name: 'Gerencia de Planificación Estratégica', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      { code: 'FRA512', name: 'Francés I', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      { code: 'ITA512', name: 'Italiano I', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      { code: 'ITC502', name: 'Introducción al Turismo de Crucero', credits: 2, semester: 5, type: SubjectType.ELECTIVE },
      // Semestre VI
      { code: 'TDI602', name: 'Turismo Digital', credits: 2, semester: 6, prereq: ['PMT502'] },
      { code: 'RPU602', name: 'Relaciones Públicas', credits: 2, semester: 6, prereq: ['GHO402'] },
      { code: 'FEP603', name: 'Formulación y Evaluación de Proyectos Turísticos', credits: 3, semester: 6, prereq: ['MIN502'] },
      { code: 'OEC602', name: 'Organización de Eventos Ceremonial y Protocolo', credits: 2, semester: 6, prereq: ['PMT502'] },
      { code: 'STT602', name: 'Sistemas de Transporte Turísticos', credits: 2, semester: 6, prereq: ['CTU522'] },
      { code: 'GST602', name: 'Gerencia de Servicio Turístico', credits: 2, semester: 6, prereq: ['PCU522'] },
      { code: 'GTH602', name: 'Gerencia de Talento Humano', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['GPE502'] },
      { code: 'FRA622', name: 'Francés II', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['FRA512'] },
      { code: 'ITA612', name: 'Italiano II', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['ITA512'] },
      { code: 'GCB602', name: 'Gerencia de Cruceros y Buque Pasaje', credits: 2, semester: 6, type: SubjectType.ELECTIVE, prereq: ['ITC502'] },
      // Semestre VII
      { code: 'ETP702', name: 'Ética Profesional', credits: 2, semester: 7, prereq: ['RPU602'] },
      { code: 'AAB702', name: 'Administración de Alimentos y Bebidas', credits: 2, semester: 7, prereq: ['OEC602'] },
      { code: 'ECO702', name: 'Ecoturismo', credits: 2, semester: 7, prereq: ['GST602'] },
      { code: 'ONI702', name: 'Organismos Nacionales e Internacionales del Turismo', credits: 2, semester: 7, prereq: ['GST602'] },
      { code: 'ING702', name: 'Introducción a la Gastronomía', credits: 2, semester: 7, prereq: ['OEC602'] },
      { code: 'SHI702', name: 'Seguridad e Higiene Industrial', credits: 2, semester: 7, prereq: ['FEP603'] },
      { code: 'RSE702', name: 'Responsabilidad Social de la Empresa', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['GTH602'] },
      { code: 'FRA732', name: 'Francés III', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['FRA622'] },
      { code: 'ITA732', name: 'Italiano III', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['ITA612'] },
      { code: 'TGE702', name: 'Técnicas Gerenciales', credits: 2, semester: 7, type: SubjectType.ELECTIVE, prereq: ['GTH602'] },
      // Semestre VIII
      { code: 'PPR814', name: 'Pasantías Profesionales', credits: 14, semester: 8 },
      { code: 'SPP803', name: 'Seminario de Pasantías Profesionales', credits: 3, semester: 8 },
    ],
  },
];

async function main() {
  console.log('🚀 Iniciando carga masiva de los 5 pensums de la UMC en Nautilus...');

  await prisma.academicTerm.upsert({
    where: { name: 'HISTORICO' },
    update: {},
    create: {
      name: 'HISTORICO',
      isActive: false,
      startDate: new Date('2000-01-01'),
      endDate: new Date('2000-01-02'),
    },
  });

  await prisma.user.upsert({
    where: { nationalId: '00000000'},
    update: {},
    create: {
        nationalId: '00000000',
        email: 'admin@umc.edu.ve',
        passwordHash: await bcrypt.hash('Admin123*', 10),
        role: Role.ADMIN,
        phoneNumber: '00000000000',
        firstName: 'Administrador',
        lastName: 'Nautilus',
        birthDate: new Date('2000-01-01'),
        careerId: null,
        mentionId: null
    }
  })

  let totalMentions = 0;
  let totalSubjects = 0;
  let totalPrereqs = 0;

  for (const careerDef of CATALOG) {
    const career = await prisma.career.upsert({
      where: { code: careerDef.code },
      update: { name: careerDef.name, totalCredits: careerDef.totalCredits },
      create: { code: careerDef.code, name: careerDef.name, totalCredits: careerDef.totalCredits },
    });

    const mentionMap = new Map<string, number>();
    for (const mentionName of careerDef.mentions) {
      const mention = await prisma.mention.upsert({
        where: {
          careerId_name: {
            careerId: career.id,
            name: mentionName,
          },
        },
        update: {},
        create: {
          name: mentionName,
          careerId: career.id,
        },
      });
      mentionMap.set(mentionName, mention.id);
      totalMentions++;
    }

    const subjectMap = new Map<string, number>();
    for (const s of careerDef.subjects) {
      const mentionId = s.mention ? (mentionMap.get(s.mention) ?? null) : null;
      const subjectType = s.type ?? SubjectType.MANDATORY;

      const subject = await prisma.subject.upsert({
        where: {
          careerId_code: {
            careerId: career.id,
            code: s.code,
          },
        },
        update: {
          name: s.name,
          credits: s.credits,
          semester: s.semester,
          type: subjectType,
          mentionId,
        },
        create: {
          code: s.code,
          name: s.name,
          credits: s.credits,
          semester: s.semester,
          type: subjectType,
          careerId: career.id,
          mentionId,
        },
      });

      subjectMap.set(s.code, subject.id);
      totalSubjects++;
    }

    for (const s of careerDef.subjects) {
      if (!s.prereq || s.prereq.length === 0) continue;
      const subjectId = subjectMap.get(s.code)!;

      for (const prereqCode of s.prereq) {
        const prerequisiteSubjectId = subjectMap.get(prereqCode);
        if (!prerequisiteSubjectId) continue;

        await prisma.subjectPrerequisite.upsert({
          where: {
            subjectId_prerequisiteSubjectId: {
              subjectId,
              prerequisiteSubjectId,
            },
          },
          update: {},
          create: {
            subjectId,
            prerequisiteSubjectId,
          },
        });
        totalPrereqs++;
      }
    }

    console.log(
      `✅ [${careerDef.code}] ${careerDef.name}: ${careerDef.mentions.length} menciones y ${careerDef.subjects.length} materias cargadas.`,
    );
  }

  console.log('--------------------------------------------------');
  console.log(
    `🎉 Catálogo UMC listo: 5 carreras, ${totalMentions} menciones, ${totalSubjects} asignaturas y ${totalPrereqs} prelaciones.`,
  );
}

main()
  .catch((e) => {
    console.error('❌ Error ejecutando el seeder:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
