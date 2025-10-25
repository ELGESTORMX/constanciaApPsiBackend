
import { Router } from 'express';
import createDocument from '../controllers/documents/createDocument.js';
import { getAllDocuments } from '../controllers/documents/getAllDocuments.js';
import { getMyLicenses } from '../controllers/documents/getMyLicenses.js';
import getDocumentById from '../controllers/documents/getDocumentById.js';
import deleteDocument from '../controllers/documents/deleteDocument.js';
import updateDocument from '../controllers/documents/updateDocument.js';
import passport from '../middlewares/passport.js';
import requireAuth from '../middlewares/requireAuth.js';
import checkActive from '../middlewares/checkActive.js';

const documents_router = Router();

// Crear documento (licencia) - requiere token válido, cualquier usuario
// POST /api/documents
// El usuario debe estar autenticado

documents_router.post('/', requireAuth, checkActive, createDocument);

// Ruta para obtener solo las licencias del usuario autenticado (rol 3 y 4)
documents_router.get('/myLicenses', requireAuth, checkActive, getMyLicenses);
// Ruta para obtener todas las licencias (solo para rol 1)
documents_router.get('/', requireAuth, checkActive, getAllDocuments);
// Obtener una licencia específica por idLicense

// Validación pública de licencia (sin token)
documents_router.get('/:idLicense', getDocumentById);
// Eliminar una licencia por idLicense

documents_router.delete('/:idLicense', requireAuth, checkActive, deleteDocument);
// Actualizar una licencia por idLicense
documents_router.put('/:idLicense', requireAuth, checkActive, updateDocument);

export default documents_router;
