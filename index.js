import 'dotenv/config';
import app from './src/app.js';
import { sequelize } from './src/config/db.js';

const PORT = process.env.PORT || 3000;

async function iniciarServidor() {
  try {
    await sequelize.authenticate();

    console.log('Conexão com banco de dados estabelecida.');

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Servidor rodando na porta ${PORT}`);
    });
  } catch (erro) {
    console.error('Erro ao iniciar a aplicação:', erro);
    process.exit(1);
  }
}

iniciarServidor();
