import { Schema, model } from 'mongoose';

let collection = 'documents';
let schema = new Schema({
  // Datos generales
  name: { type: String, required: true },
  curp: { type: String, required: true },
  idLicense: { type: String, required: true, unique: true }, // Usado como folio/identificador de constancia
  scope: { type: String, enum: ['ESTATAL','FEDERAL'], default: 'FEDERAL' },

  // Medios (opcionales en constancia)
  photo: { type: String, required: false }, // URL de la foto
  signature: { type: String, required: false }, // Firma digital (opcional para constancia)
  fingerprint: { type: String, required: false }, // Huella dactilar (opcional)

  // Campos de Constancia de Aptitud Psicofísica
  numeroAptitudPsicofisica: { type: String, trim: true },
  vigenciaMedica: { type: String, trim: true }, // DD/MM/AAAA
  fechaExamen: { type: String, trim: true }, // DD/MM/AAAA
  nacionalidad: { type: String, trim: true },
  genero: { type: String, trim: true },
  modoTransporte: { type: String, trim: true }, // p.ej. CARGA, PASAJE, etc.
  numeroExamen: { type: String, trim: true },
  lentes: { type: Boolean, default: false },
  aereos: { type: Boolean, default: false },
  contacto: { type: Boolean, default: false },
  observaciones: { type: String, trim: true },
  medicoResponsable: { type: String, trim: true },
  cedulaProfesional: { type: String, trim: true },
  centroMedico: { type: String, trim: true }, // Lugar de práctica del examen

  // Campos para Recibo
  receiptNumber: { type: String, trim: true },
  fechaPago: { type: String, trim: true }, // DD/MM/AAAA

  // Campos federales heredados (algunos útiles para búsquedas/recibos)
  categoriasFederales: { type: [String], default: undefined },
  categoriasTexto: { type: String, index: true },
  rfc: { type: String, trim: true },
  numeroControl: { type: String, trim: true },
  folioMedico: { type: String, trim: true },
  tipoServicio: { type: String, trim: true },
  numeroEmpleado: { type: String, trim: true },
  enteEmisor: { type: String, trim: true },
  estadoEmision: { type: String, trim: true },
  claseVehicular: { type: String, trim: true },

  // Fechas generales (algunas opcionales para constancia)
  expeditionDate: { type: String, required:false },
  expeditionTime: { type: String, required:false },
  expirationDate: { type: String, required:false },
  antiquityDate: { type: String, required:false },

  // Metadatos
  adress: { type: String, required: false },
  createdBy: { type: Schema.Types.ObjectId, ref: 'users' },
  createdAt: { type: Date, default: () => new Date() },
  updatedAt: { type: Date, default: () => new Date() }
}, {
  timestamps: false // Deshabilitamos el automático
});

// Índices para acelerar búsquedas por idLicense y texto de categorías y CURP
schema.index({ idLicense: 1, categoriasTexto: 1 });
schema.index({ curp: 1 });

// Función util para validar fecha dd/mm/aaaa y existencia real (bisiesto incluido)
function isValidDDMMYYYY(str) {
  if (typeof str !== 'string') return false;
  const m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const d = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const y = parseInt(m[3], 10);
  if (mo < 1 || mo > 12) return false;
  const daysInMonth = [31, (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (d < 1 || d > daysInMonth[mo - 1]) return false;
  return true;
}

function isValidHHMMSS(str) {
  if (typeof str !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(str);
}

// Middleware para actualizar updatedAt con hora local
schema.pre('save', function(next) {
  if (!this.isNew) {
    this.updatedAt = new Date();
  }
  // Derivar categoriasTexto si existen categorías federales
  if (Array.isArray(this.categoriasFederales) && this.categoriasFederales.length) {
    this.categoriasTexto = this.categoriasFederales.join('/').toUpperCase();
  }
  // Derivar categorías
  if (this.rfc) {
    this.rfc = this.rfc.toUpperCase().trim();
    const rfcRegex = /^([A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3})$/;
    if (!rfcRegex.test(this.rfc)) {
      return next(new Error('RFC inválido (formato esperado XIII010101XXX)'));
    }
  }
  // Validar vigenciaMedica dd/mm/yyyy simple
  if (this.vigenciaMedica) {
    if (!isValidDDMMYYYY(this.vigenciaMedica)) {
      return next(new Error('vigenciaMedica inválida (DD/MM/AAAA real)'));
    }
  }
  if (this.fechaPago) {
    if (!isValidDDMMYYYY(this.fechaPago)) {
      return next(new Error('fechaPago inválida (DD/MM/AAAA real)'));
    }
  }
  // Validar fechas conocidas en formato DD/MM/AAAA
  if (this.fechaExamen && !isValidDDMMYYYY(this.fechaExamen)) {
    return next(new Error('fechaExamen inválida (DD/MM/AAAA real)'));
  }
  // Validar expeditionDate, expirationDate, antiquityDate
  ['expeditionDate','expirationDate','antiquityDate'].forEach(f => {
    if (this[f] && !isValidDDMMYYYY(this[f])) {
      return next(new Error(`${f} inválida (DD/MM/AAAA real)`));
    }
  });
  if (this.expeditionTime && !isValidHHMMSS(this.expeditionTime)) {
    return next(new Error('expeditionTime inválida (HH:MM:SS 24h)'));
  }
  next();
});

// Middleware para findOneAndUpdate, updateOne, etc.
schema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function(next) {
  const update = this.getUpdate() || {};
  update.updatedAt = new Date();
  // Derivar categoriasTexto si se envían nuevas categorías
  if (update.categoriasFederales && Array.isArray(update.categoriasFederales) && update.categoriasFederales.length) {
    update.categoriasTexto = update.categoriasFederales.join('/').toUpperCase();
  }
  // Validaciones en update (solo si se cambia RFC / vigencia)
  if (update.rfc) {
    update.rfc = String(update.rfc).toUpperCase().trim();
    const rfcRegex = /^([A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3})$/;
    if (!rfcRegex.test(update.rfc)) {
      return next(new Error('RFC inválido (formato esperado XIII010101XXX)'));
    }
  }
  if (update.vigenciaMedica) {
    if (!isValidDDMMYYYY(update.vigenciaMedica)) {
      return next(new Error('vigenciaMedica inválida (DD/MM/AAAA real)'));
    }
  }
  if (update.fechaPago) {
    if (!isValidDDMMYYYY(update.fechaPago)) {
      return next(new Error('fechaPago inválida (DD/MM/AAAA real)'));
    }
  }
  if (update.fechaExamen && !isValidDDMMYYYY(update.fechaExamen)) {
    return next(new Error('fechaExamen inválida (DD/MM/AAAA real)'));
  }
  ['expeditionDate','expirationDate','antiquityDate'].forEach(f => {
    if (update[f] && !isValidDDMMYYYY(update[f])) {
      return next(new Error(`${f} inválida (DD/MM/AAAA real)`));
    }
  });
  if (update.expeditionTime && !isValidHHMMSS(update.expeditionTime)) {
    return next(new Error('expeditionTime inválida (HH:MM:SS 24h)'));
  }
  this.set(update);
  next();
});

let Documents = model(collection, schema);
export default Documents;
