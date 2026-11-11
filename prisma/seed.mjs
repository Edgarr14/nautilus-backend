import 'dotenv/config';
import {
  PrismaClient,
  Role,
  DayOfWeek,
  EnrollmentStatus,
  RecordStatus,
  MediaType,
  DocumentType,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌊 Iniciando seed para la Universidad Nacional Experimental Marítima del Caribe (UMC)...');

  // 1. Limpieza previa (orden inverso de dependencias)
  await prisma.teacherFeedback.deleteMany();
  await prisma.submissionAttachment.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.postAttachment.deleteMany();
  await prisma.classroomPost.deleteMany();
  await prisma.scheduleBlock.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.section.deleteMany();
  await prisma.officialDocument.deleteMany();
  await prisma.institutionalNews.deleteMany();
  await prisma.academicRecord.deleteMany();
  await prisma.academicTerm.deleteMany();
  await prisma.subjectPrerequisite.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.user.deleteMany();
  await prisma.career.deleteMany();
  await prisma.mediaAsset.deleteMany();

  // 2. Carreras de la UMC (Ingenierías, Licenciaturas y TSU)
  const careersData = [
    // Ingenierías
    {
      code: 'ING-MAR-OP',
      name: 'Ingeniería Marítima - Mención Operaciones (Tercer Oficial de Navegación)',
      totalCredits: 185,
    },
    {
      code: 'ING-MAR-IM',
      name: 'Ingeniería Marítima - Mención Instalaciones Marinas (Tercer Oficial de Máquinas)',
      totalCredits: 185,
    },
    {
      code: 'ING-INF',
      name: 'Ingeniería en Informática (Desarrollo de Software, Redes y Sistemas de Información)',
      totalCredits: 175,
    },
    {
      code: 'ING-AMB',
      name: 'Ingeniería Ambiental (Gestión Ecológica, Prevención del Impacto Ambiental y Desarrollo Sustentable)',
      totalCredits: 172,
    },
    // Licenciaturas
    {
      code: 'LIC-ADM-GT',
      name: 'Licenciatura en Administración - Mención Gestión de Transporte',
      totalCredits: 165,
    },
    {
      code: 'LIC-ADM-CI',
      name: 'Licenciatura en Administración - Mención Comercio Internacional',
      totalCredits: 165,
    },
    {
      code: 'LIC-TUR',
      name: 'Licenciatura en Turismo (Gestión de Servicios Turísticos, Hotelería y Desarrollo Regional)',
      totalCredits: 160,
    },
    // Técnico Superior Universitario (TSU)
    {
      code: 'TSU-TA',
      name: 'TSU en Transporte Acuático (Operación y Logística del Transporte Marítimo y Fluvial)',
      totalCredits: 105,
    },
  ];

  const careersByCode = {};
  for (const c of careersData) {
    const created = await prisma.career.create({ data: c });
    careersByCode[c.code] = created;
  }
  console.log(`✅ ${Object.keys(careersByCode).length} carreras y menciones de la UMC registradas.`);

  // 3. Archivos Multimedia de prueba (Avatares, Banners, Videos, Notas de voz, PDFs)
  const bannerUMC = await prisma.mediaAsset.create({
    data: {
      fileName: 'buque-escuela-umc-catia-la-mar.webp',
      fileUrl: 'https://cdn.umc.edu.ve/media/buque-escuela-umc-catia-la-mar.webp',
      mimeType: 'image/webp',
      mediaType: MediaType.IMAGE,
      sizeInBytes: 425984,
    },
  });

  const videoSimulador = await prisma.mediaAsset.create({
    data: {
      fileName: 'practica-simulador-puente-radar-arpa.mp4',
      fileUrl: 'https://cdn.umc.edu.ve/media/practica-simulador-puente-radar-arpa.mp4',
      mimeType: 'video/mp4',
      mediaType: MediaType.VIDEO,
      sizeInBytes: 18450920,
      durationSec: 420,
    },
  });

  const guiaPDF = await prisma.mediaAsset.create({
    data: {
      fileName: 'convenio-stcw-78-enmendado-umc.pdf',
      fileUrl: 'https://cdn.umc.edu.ve/media/convenio-stcw-78-enmendado-umc.pdf',
      mimeType: 'application/pdf',
      mediaType: MediaType.DOCUMENT,
      sizeInBytes: 1540200,
    },
  });

  const notaVozDocente = await prisma.mediaAsset.create({
    data: {
      fileName: 'correccion-maniobra-atraque.webm',
      fileUrl: 'https://cdn.umc.edu.ve/media/correccion-maniobra-atraque.webm',
      mimeType: 'audio/webm',
      mediaType: MediaType.AUDIO,
      sizeInBytes: 98304,
      durationSec: 38,
    },
  });

  // 4. Usuarios: Coordinador, Docentes y Cadetes / Estudiantes UMC
  const coordinator = await prisma.user.create({
    data: {
      nationalId: 'V-12450890',
      email: 'coordinacion.academica@umc.edu.ve',
      passwordHash: '$2b$10$UMCCoordinatorHashedPasswordExample1234567890',
      firstName: 'Cap. de Altura Carlos',
      lastName: 'Rivas Betancourt',
      role: Role.COORDINATOR,
    },
  });

  const teacherNav = await prisma.user.create({
    data: {
      nationalId: 'V-14890123',
      email: 'h.montilla@umc.edu.ve',
      passwordHash: '$2b$10$UMCTeacherHashedPasswordExample1234567890',
      firstName: 'Cap. Héctor',
      lastName: 'Montilla Salazar',
      role: Role.TEACHER,
    },
  });

  const teacherInf = await prisma.user.create({
    data: {
      nationalId: 'V-17654321',
      email: 'm.marcano@umc.edu.ve',
      passwordHash: '$2b$10$UMCTeacherHashedPasswordExample1234567890',
      firstName: 'Ing. Mariana',
      lastName: 'Marcano Lugo',
      role: Role.TEACHER,
    },
  });

  const studentMarOp = await prisma.user.create({
    data: {
      nationalId: 'V-29845112',
      email: 'alejandro.salazar@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Alejandro',
      lastName: 'Salazar Velásquez',
      role: Role.STUDENT,
      careerId: careersByCode['ING-MAR-OP'].id,
    },
  });

  const studentMarIm = await prisma.user.create({
    data: {
      nationalId: 'V-30112458',
      email: 'valeria.quintero@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Valeria',
      lastName: 'Quintero Padrón',
      role: Role.STUDENT,
      careerId: careersByCode['ING-MAR-IM'].id,
    },
  });

  const studentInf = await prisma.user.create({
    data: {
      nationalId: 'V-30567891',
      email: 'gabriel.narvaez@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Gabriel',
      lastName: 'Narváez Ordaz',
      role: Role.STUDENT,
      careerId: careersByCode['ING-INF'].id,
    },
  });

  await prisma.user.create({
    data: {
      nationalId: 'V-31002345',
      email: 'sofia.caraballo@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Sofía',
      lastName: 'Caraballo Méndez',
      role: Role.STUDENT,
      careerId: careersByCode['ING-AMB'].id,
    },
  });

  await prisma.user.create({
    data: {
      nationalId: 'V-30998120',
      email: 'diego.alvarado@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Diego',
      lastName: 'Alvarado Gil',
      role: Role.STUDENT,
      careerId: careersByCode['LIC-ADM-CI'].id,
    },
  });

  await prisma.user.create({
    data: {
      nationalId: 'V-31120554',
      email: 'andres.bolivar@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Andrés',
      lastName: 'Bolívar Tovar',
      role: Role.STUDENT,
      careerId: careersByCode['LIC-ADM-GT'].id,
    },
  });

  await prisma.user.create({
    data: {
      nationalId: 'V-31445670',
      email: 'camila.rojas@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Camila',
      lastName: 'Rojas Figuera',
      role: Role.STUDENT,
      careerId: careersByCode['LIC-TUR'].id,
    },
  });

  await prisma.user.create({
    data: {
      nationalId: 'V-31887210',
      email: 'luis.peraza@est.umc.edu.ve',
      passwordHash: '$2b$10$UMCStudentHashedPasswordExample1234567890',
      firstName: 'Luis',
      lastName: 'Peraza Cedeño',
      role: Role.STUDENT,
      careerId: careersByCode['TSU-TA'].id,
    },
  });

  console.log('✅ Usuarios de la UMC (Coordinador, Docentes y Estudiantes por carrera) creados.');

  // 5. Materias representativas por carrera en la UMC
  const navCostera = await prisma.subject.create({
    data: {
      code: 'NAV-101',
      name: 'Navegación Costera y Estima',
      credits: 4,
      semester: 1,
      careerId: careersByCode['ING-MAR-OP'].id,
    },
  });

  const navAstronomica = await prisma.subject.create({
    data: {
      code: 'NAV-201',
      name: 'Navegación Astronómica y Electrónica (ECDIS/ARPA)',
      credits: 4,
      semester: 2,
      careerId: careersByCode['ING-MAR-OP'].id,
    },
  });

  const maniobraBuque = await prisma.subject.create({
    data: {
      code: 'MAN-301',
      name: 'Maniobra del Buque y Reglamentos (COLREG)',
      credits: 4,
      semester: 3,
      careerId: careersByCode['ING-MAR-OP'].id,
    },
  });

  const termodinamicaMarina = await prisma.subject.create({
    data: {
      code: 'MAQ-101',
      name: 'Termodinámica y Motores Diesel Marinos',
      credits: 4,
      semester: 1,
      careerId: careersByCode['ING-MAR-IM'].id,
    },
  });

  const centralesAuxiliares = await prisma.subject.create({
    data: {
      code: 'MAQ-201',
      name: 'Calderas, Turbinas y Sistemas Auxiliares de Guardia',
      credits: 4,
      semester: 2,
      careerId: careersByCode['ING-MAR-IM'].id,
    },
  });

  const algoritmos = await prisma.subject.create({
    data: {
      code: 'INF-101',
      name: 'Algoritmos y Estructuras de Datos',
      credits: 4,
      semester: 1,
      careerId: careersByCode['ING-INF'].id,
    },
  });

  const ingSoftware = await prisma.subject.create({
    data: {
      code: 'INF-302',
      name: 'Ingeniería de Software y Sistemas de Información Portuaria',
      credits: 4,
      semester: 3,
      careerId: careersByCode['ING-INF'].id,
    },
  });

  await prisma.subject.create({
    data: {
      code: 'AMB-201',
      name: 'Ecología Marina y Prevención de Contaminación (MARPOL)',
      credits: 3,
      semester: 2,
      careerId: careersByCode['ING-AMB'].id,
    },
  });

  await prisma.subject.create({
    data: {
      code: 'ADM-204',
      name: 'Administración Portuaria y Fletamento de Buques',
      credits: 4,
      semester: 2,
      careerId: careersByCode['LIC-ADM-GT'].id,
    },
  });

  await prisma.subject.create({
    data: {
      code: 'ACI-205',
      name: 'Legislación Aduanera e Incoterms Marítimos',
      credits: 4,
      semester: 2,
      careerId: careersByCode['LIC-ADM-CI'].id,
    },
  });

  await prisma.subject.create({
    data: {
      code: 'TUR-102',
      name: 'Gestión de Cruceros, Hotelería y Desarrollo Turístico Costero',
      credits: 3,
      semester: 1,
      careerId: careersByCode['LIC-TUR'].id,
    },
  });

  await prisma.subject.create({
    data: {
      code: 'TTA-103',
      name: 'Estiba, Manejo de Carga y Logística Fluvial-Marítima',
      credits: 4,
      semester: 1,
      careerId: careersByCode['TSU-TA'].id,
    },
  });

  // Prelaciones curriculares
  await prisma.subjectPrerequisite.createMany({
    data: [
      { subjectId: navAstronomica.id, prerequisiteId: navCostera.id },
      { subjectId: maniobraBuque.id, prerequisiteId: navAstronomica.id },
      { subjectId: centralesAuxiliares.id, prerequisiteId: termodinamicaMarina.id },
      { subjectId: ingSoftware.id, prerequisiteId: algoritmos.id },
    ],
  });

  console.log('✅ Pensum y prelaciones de materias UMC creados.');

  // 6. Períodos Académicos (2026-I cerrado y 2026-II activo)
  const termPast = await prisma.academicTerm.create({
    data: {
      name: '2026-I',
      startDate: new Date('2026-03-02T08:00:00Z'),
      endDate: new Date('2026-07-17T18:00:00Z'),
      isActive: false,
    },
  });

  const termActive = await prisma.academicTerm.create({
    data: {
      name: '2026-II',
      startDate: new Date('2026-09-14T08:00:00Z'),
      endDate: new Date('2027-01-29T18:00:00Z'),
      isActive: true,
    },
  });

  // 7. Historial Académico y Secciones del semestre activo
  await prisma.academicRecord.createMany({
    data: [
      {
        studentId: studentMarOp.id,
        subjectId: navCostera.id,
        termId: termPast.id,
        finalGrade: 18.5,
        status: RecordStatus.PASSED,
      },
      {
        studentId: studentMarOp.id,
        subjectId: navAstronomica.id,
        termId: termActive.id,
        status: RecordStatus.IN_PROGRESS,
      },
      {
        studentId: studentInf.id,
        subjectId: algoritmos.id,
        termId: termPast.id,
        finalGrade: 19.0,
        status: RecordStatus.PASSED,
      },
      {
        studentId: studentInf.id,
        subjectId: ingSoftware.id,
        termId: termActive.id,
        status: RecordStatus.IN_PROGRESS,
      },
    ],
  });

  const sectionNav = await prisma.section.create({
    data: {
      code: 'OP-01',
      capacity: 30,
      colorHex: '#0284C7',
      subjectId: navAstronomica.id,
      termId: termActive.id,
      teacherId: teacherNav.id,
      scheduleBlocks: {
        create: [
          {
            dayOfWeek: DayOfWeek.MONDAY,
            startTime: '07:30',
            endTime: '09:50',
            classroom: 'Simulador de Puente Full-Mission (Edif. Náutico)',
          },
          {
            dayOfWeek: DayOfWeek.WEDNESDAY,
            startTime: '07:30',
            endTime: '09:10',
            classroom: 'Sala de Cartografía Náutica B-04',
          },
        ],
      },
    },
  });

  const sectionInf = await prisma.section.create({
    data: {
      code: 'INF-02',
      capacity: 35,
      colorHex: '#4F46E5',
      subjectId: ingSoftware.id,
      termId: termActive.id,
      teacherId: teacherInf.id,
      scheduleBlocks: {
        create: [
          {
            dayOfWeek: DayOfWeek.TUESDAY,
            startTime: '10:00',
            endTime: '12:20',
            classroom: 'Laboratorio de Telemática y Redes 2',
          },
          {
            dayOfWeek: DayOfWeek.THURSDAY,
            startTime: '10:00',
            endTime: '11:40',
            classroom: 'Aula A-14 (Escuela de Ingeniería)',
          },
        ],
      },
    },
  });

  // 8. Inscripciones activas
  await prisma.enrollment.createMany({
    data: [
      {
        studentId: studentMarOp.id,
        sectionId: sectionNav.id,
        status: EnrollmentStatus.ENROLLED,
      },
      {
        studentId: studentInf.id,
        sectionId: sectionInf.id,
        status: EnrollmentStatus.ENROLLED,
      },
    ],
  });

  // 9. Publicaciones en el Classroom Multimedia y Asignaciones
  await prisma.classroomPost.create({
    data: {
      sectionId: sectionNav.id,
      authorId: teacherNav.id,
      title: 'Guía STCW-78 y Simulación de Guardia en Puente con Radar ARPA',
      content:
        'Cadetes de Ingeniería Marítima (Mención Operaciones): adjunto el video demostrativo de ploteo radar y el compendio STCW para la práctica de esta semana en el simulador de Catia La Mar.',
      attachments: {
        create: [{ mediaId: videoSimulador.id }, { mediaId: guiaPDF.id }],
      },
    },
  });

  const assignmentNav = await prisma.assignment.create({
    data: {
      sectionId: sectionNav.id,
      title: 'Plan de Viaje y Derrota Náutica: La Guaira – Punta Cardón',
      description:
        'Elaborar el trazado de derrota en carta electrónica ECDIS, cálculo de abatimiento por corriente y maniobra de aproximación según normas OMI.',
      dueDate: new Date('2026-11-25T23:59:00Z'),
      maxScore: 20.0,
      weightPct: 25.0,
    },
  });

  const submissionNav = await prisma.submission.create({
    data: {
      assignmentId: assignmentNav.id,
      studentId: studentMarOp.id,
      comment:
        'Capitán Montilla, adjunto el cálculo de rumbos verdaderos, waypoints y video del ejercicio en el simulador.',
      attachments: {
        create: [{ mediaId: videoSimulador.id }],
      },
    },
  });

  await prisma.teacherFeedback.create({
    data: {
      submissionId: submissionNav.id,
      teacherId: teacherNav.id,
      score: 19.0,
      textComment:
        'Excelente trazado de derrota y verificación de sondas de seguridad en la recalada. Escucha la nota de voz con un detalle sobre el CPA en el canal de tráfico.',
      voiceNoteAssetId: notaVozDocente.id,
    },
  });

  // 10. Noticias Institucionales y Documentos Oficiales de la UMC
  await prisma.institutionalNews.create({
    data: {
      title: 'UMC inicia período 2026-II y prácticas en Simuladores de Navegación y Máquinas en Catia La Mar',
      summary:
        'La Universidad Nacional Experimental Marítima del Caribe da la bienvenida a los cadetes y estudiantes de Ingeniería Marítima (Operaciones e Instalaciones Marinas), Informática, Ambiental, Administración, Turismo y TSU en Transporte Acuático.',
      authorId: coordinator.id,
      mediaId: bannerUMC.id,
      isPublished: true,
    },
  });

  await prisma.officialDocument.create({
    data: {
      studentId: studentMarOp.id,
      termId: termActive.id,
      type: DocumentType.STUDY_CERTIFICATE,
      pdfAssetId: guiaPDF.id,
    },
  });

  console.log('🚢 ¡Seed de la UMC completado con éxito!');
}

main()
  .catch((e) => {
    console.error('❌ Error ejecutando el seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

