import type { DemoUser } from '../types/auth'

export const CORPORATE_DOMAIN = '@qroma.com.pe'

export const DEMO_USERS: DemoUser[] = [
  {
    email: 'prueba1@qroma.com.pe',
    password: 'PRUEBA1234',
    displayName: 'Usuario Colaborador',
    role: 'COLLABORATOR',
    roleLabel: 'Colaborador',
    portalPath: '/colaborador',
    profile: {
      phone: '999 123 456',
      department: 'Operaciones',
      position: 'Analista de subastas',
      bio: 'Colaborador activo en la gestión de adquisiciones y seguimiento de oportunidades del portal.',
    },
  },
  {
    email: 'prueba.ti@qroma.com.pe',
    password: 'PRUEBA1234',
    displayName: 'Usuario TI',
    role: 'IT',
    roleLabel: 'Área de TI',
    portalPath: '/ti',
    profile: {
      phone: '998 654 321',
      department: 'Tecnología',
      position: 'Especialista TI',
      bio: 'Responsable de inventario, validación técnica y coordinación de entregas.',
    },
  },
  {
    email: 'prueba.contabilidad@qroma.com.pe',
    password: 'PRUEBA1234',
    displayName: 'Usuario Contabilidad',
    role: 'ACCOUNTING',
    roleLabel: 'Contabilidad',
    portalPath: '/contabilidad',
    profile: {
      phone: '997 888 777',
      department: 'Contabilidad',
      position: 'Analista contable',
      bio: 'Control de valorización, comprobantes y seguimiento de resultados financieros.',
    },
  },
  {
    email: 'prueba2@qroma.com.pe',
    password: 'PRUEBA1234',
    displayName: 'Usuario Colaborador 02',
    role: 'COLLABORATOR',
    roleLabel: 'Colaborador',
    portalPath: '/colaborador',
    profile: {
      phone: '988 456 123',
      department: 'Ventas',
      position: 'Coordinador de compras',
      bio: 'Participa en ofertas y revisión de compras del portal Qroma Exchange.',
    },
  },
  {
    email: 'prueba.serviciossociales@qroma.com.pe',
    password: 'PRUEBA1234',
    displayName: 'Usuario Servicios Sociales',
    role: 'SOCIAL_SERVICES',
    roleLabel: 'Servicios Sociales',
    portalPath: '/servicios-sociales',
    profile: {
      phone: '991 222 333',
      department: 'Servicios sociales',
      position: 'Especialista de facturación',
      bio: 'Gestiona requerimientos del área social, comprobantes y seguimiento documental.',
    },
  },
  {
    email: 'gnunez@qroma.com.pe',
    password: 'PRUEBA1234',
    displayName: 'Gustavo Núñez',
    role: 'COLLABORATOR',
    roleLabel: 'Colaborador',
    portalPath: '/colaborador',
    profile: {
      phone: '',
      department: 'Pruebas corporativas',
      position: 'Colaborador',
      bio: 'Cuenta corporativa real utilizada para probar las subastas y las notificaciones por correo.',
    },
  },
]
