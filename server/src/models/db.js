const Datastore = require('nedb-promises');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', 'data');

const users = Datastore.create({
  filename: path.join(dataDir, 'users.db'),
  autoload: true,
});

const businesses = Datastore.create({
  filename: path.join(dataDir, 'businesses.db'),
  autoload: true,
});

const documents = Datastore.create({
  filename: path.join(dataDir, 'documents.db'),
  autoload: true,
});

const complianceEvents = Datastore.create({
  filename: path.join(dataDir, 'complianceEvents.db'),
  autoload: true,
});

// Create indexes for common queries
users.ensureIndex({ fieldName: 'email', unique: true });
businesses.ensureIndex({ fieldName: 'userId' });
documents.ensureIndex({ fieldName: 'businessId' });
complianceEvents.ensureIndex({ fieldName: 'businessId' });

module.exports = {
  users,
  businesses,
  documents,
  complianceEvents,
};
