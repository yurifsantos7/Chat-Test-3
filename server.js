const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, {
    maxHttpBufferSize: 1e7 // Aumenta o limite para 10MB para permitir envio de imagens/avatares
});

app.use(express.static(__dirname));

// Lista para guardar os utilizadores conectados { id, name, avatar }
let users = {};

io.on('connection', (socket) => {
    console.log('Utilizador conectado:', socket.id);

    // Login com nome e avatar
    socket.on('user login', (userData) => {
        users[socket.id] = {
            id: socket.id,
            name: userData.name,
            avatar: userData.avatar || 'https://via.placeholder.com/40'
        };
        
        io.emit('update users', Object.values(users));
        
        // Aviso de novo utilizador no chat público
        socket.broadcast.emit('chat message', {
            name: 'Sistema',
            text: `${userData.name} entrou no chat.`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            system: true
        });
    });

    // Mensagem para o chat público
    socket.on('chat message', (data) => {
        io.emit('chat message', {
            id: socket.id,
            name: data.name,
            avatar: data.avatar,
            text: data.text,
            image: data.image || null,
            time: data.time
        });
    });

    // Mensagem Privada (Direta)
    socket.on('private message', (data) => {
        const targetSocketId = data.to;
        const privateData = {
            fromId: socket.id,
            toId: targetSocketId,
            name: data.name, // Padronizado para 'name' igual ao chat público
            avatar: data.avatar,
            text: data.text,
            image: data.image || null,
            time: data.time,
            isPrivate: true
        };
        
        // Envia para o destinatário e de volta para o remetente
        socket.to(targetSocketId).emit('private message', privateData);
        socket.emit('private message', privateData);
    });

    // Desconexão
    socket.on('disconnect', () => {
        if (users[socket.id]) {
            const disconnectedUser = users[socket.id].name;
            delete users[socket.id];
            io.emit('update users', Object.values(users));
            io.emit('chat message', {
                name: 'Sistema',
                text: `${disconnectedUser} saiu do chat.`,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                system: true
            });
        }
        console.log('Utilizador desconectado:', socket.id);
    });
});

// Porta dinâmica obrigatória para hospedagem no Render
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});

