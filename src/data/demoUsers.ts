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
},
{
email: 'prueba.ti@qroma.com.pe',
password: 'PRUEBA1234',
displayName: 'Usuario TI',
role: 'IT',
roleLabel: 'Área de TI',
portalPath: '/ti',
},
{
email: 'prueba.contabilidad@qroma.com.pe',
password: 'PRUEBA1234',
displayName: 'Usuario Contabilidad',
role: 'ACCOUNTING',
roleLabel: 'Contabilidad',
portalPath: '/contabilidad',
},
{
  email: 'prueba2@qroma.com.pe',
  password: 'PRUEBA1234',
  displayName: 'Usuario Colaborador 02',
  role: 'COLLABORATOR',
  roleLabel: 'Colaborador',
  portalPath: '/colaborador',
},
{
  email: 'prueba.serviciossociales@qroma.com.pe',
  password: 'PRUEBA1234',
  displayName: 'Usuario Servicios Sociales',
  role: 'SOCIAL_SERVICES',
  roleLabel: 'Servicios Sociales',
  portalPath: '/servicios-sociales',
},

]
