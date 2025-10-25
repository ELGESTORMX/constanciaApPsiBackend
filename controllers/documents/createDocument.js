import Documents from '../../models/Documents.js';
import Users from '../../models/Users.js';
import cache from '../../utils/cache.js';

// Controlador para crear un nuevo documento (licencia)
export default async function createDocument(req, res) {
  try {
    const {
      name,
      photo,
  signature,
  fingerprint,
      curp,
      adress,
      idLicense,
      expeditionDate,
      expeditionTime,
      expirationDate,
      antiquityDate,
      // Constancia
      numeroAptitudPsicofisica,
      vigenciaMedica,
      fechaExamen,
      nacionalidad,
      genero,
      modoTransporte,
      numeroExamen,
      lentes,
      aereos,
      contacto,
      observaciones,
      medicoResponsable,
      cedulaProfesional,
      centroMedico,
  // Recibo
  receiptNumber,
  fechaPago,
      // Federales opcionales heredados
      categoriasFederales,
      rfc,
      numeroControl,
      folioMedico,
      tipoServicio,
      numeroEmpleado,
      enteEmisor,
      estadoEmision,
      claseVehicular,
      documentKind
    } = req.body;

    const scope = 'FEDERAL';

    // Obtener usuario autenticado (passport agrega req.user)
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'No autenticado.' });
    }

    // Si no es superAdmin (role !== 1), validar creationLimit (pero NO descontar aún)
    if (user.role !== 1) {
      // Buscar usuario actualizado por si creationLimit cambió
      const dbUser = await Users.findById(user._id);
      if (!dbUser) {
        return res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
      }
      if (dbUser.creationLimit <= 0) {
        return res.status(403).json({ success: false, message: 'No tienes permisos para crear más licencias.' });
      }
      // Guardar referencia para descontar después
      req.dbUser = dbUser;
    }

    // Si algún campo string requerido viene como "", lo convertimos a undefined para que falle la validación de mongoose
    function cleanStr(val) {
      return typeof val === 'string' && val.trim() === '' ? undefined : val;
    }
    // Validaciones específicas para Constancia/AP aptitud psicofísica
    const kind = (documentKind || 'CONSTANCIA').toUpperCase();
    if (kind === 'CONSTANCIA' || kind === 'APTITUD_PSICOFISICA') {
      const faltantes = [];
      if (!name) faltantes.push('name');
      if (!curp) faltantes.push('curp');
      if (!idLicense) faltantes.push('idLicense');
      if (!numeroAptitudPsicofisica) faltantes.push('numeroAptitudPsicofisica');
      if (!fechaExamen && !expeditionDate) faltantes.push('fechaExamen');
      if (!vigenciaMedica) faltantes.push('vigenciaMedica');
      if (faltantes.length) {
        return res.status(400).json({ success:false, message: 'Faltan campos requeridos de constancia', fields: faltantes });
      }
    }

    const doc = new Documents({
      // generales
      name: cleanStr(name),
      photo: cleanStr(photo),
      signature: cleanStr(signature),
  fingerprint: cleanStr(fingerprint),
      curp: cleanStr(curp),
      scope,
      adress: cleanStr(adress),
      idLicense: cleanStr(idLicense),
      // fechas generales opcionales
      expeditionDate: cleanStr(expeditionDate),
      expeditionTime: cleanStr(expeditionTime),
      expirationDate: cleanStr(expirationDate),
      antiquityDate: cleanStr(antiquityDate),

      // constancia
      numeroAptitudPsicofisica: cleanStr(numeroAptitudPsicofisica),
      vigenciaMedica: cleanStr(vigenciaMedica),
      fechaExamen: cleanStr(fechaExamen || expeditionDate),
      nacionalidad: cleanStr(nacionalidad),
      genero: cleanStr(genero),
      modoTransporte: cleanStr(modoTransporte),
      numeroExamen: cleanStr(numeroExamen),
      lentes: Boolean(lentes),
      aereos: Boolean(aereos),
      contacto: Boolean(contacto),
      observaciones: cleanStr(observaciones),
      medicoResponsable: cleanStr(medicoResponsable),
      cedulaProfesional: cleanStr(cedulaProfesional),
      centroMedico: cleanStr(centroMedico),

  // recibo
  receiptNumber: cleanStr(receiptNumber),
  fechaPago: cleanStr(fechaPago),

      // federales heredados (opcionales)
      categoriasFederales: Array.isArray(categoriasFederales) && categoriasFederales.length ? categoriasFederales : undefined,
      rfc: cleanStr(rfc),
      numeroControl: cleanStr(numeroControl),
      folioMedico: cleanStr(folioMedico),
      tipoServicio: cleanStr(tipoServicio),
      numeroEmpleado: cleanStr(numeroEmpleado),
      enteEmisor: cleanStr(enteEmisor),
      estadoEmision: cleanStr(estadoEmision),
      claseVehicular: cleanStr(claseVehicular),

      createdBy: String(user._id)
    });

    await doc.save();

    // Si no es superAdmin, descontar creationLimit SOLO si se guardó la licencia
    if (user.role !== 1 && req.dbUser) {
      req.dbUser.creationLimit -= 1;
      await req.dbUser.save();
    }

    res.status(201).json({ success: true, document: doc });
    cache.invalidateDocuments();
  } catch (error) {
    // Log detallado para depuración
    console.error('Error al crear documento:', error);
    // Error de duplicado de idLicense
    if (error.code === 11000 && error.keyPattern?.idLicense) {
      return res.status(400).json({ success: false, message: 'El número de licencia ya existe.' });
    }
    res.status(500).json({ success: false, message: 'Error al crear el documento', details: error.message, stack: error.stack });
  }
}
