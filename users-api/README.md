# Prueba Técnica - Sistema CRUD de Usuarios

## Cómo correr el proyecto

### Requisitos previos
- Node.js 18 o superior
- Docker y Docker Compose (para levantar las bases de datos)

### Pasos

1. Copiar los archivos de entorno de ejemplo:

   ```bash
   cp .env.example .env
   cp users-api/.env.example users-api/.env
   ```

2. Levantar las bases de datos con Docker desde la raíz del repo:

   ```bash
   docker compose up -d
   ```

   Esto arranca Postgres en el puerto `5432` y MongoDB en el `27017`, usando las variables del `.env` del root.

3. Instalar las dependencias de la API:

   ```bash
   cd users-api
   npm install
   ```

4. Revisar el `.env` de la API. Lo importante es la variable `DB_ENGINE`, que decide qué motor usar:

   ```
   DB_ENGINE=postgres   # o "mongo"
   ```

   Y, si vas a probar el endpoint de notificaciones, completar las credenciales de Twilio (sin ellas la app igual arranca, solo se desactiva ese endpoint).

5. Arrancar la API contra el motor que quieras:

   ```bash
   npm run start:pg      # arranca contra PostgreSQL
   npm run start:mongo   # arranca contra MongoDB
   ```

   Para cambiar de motor alcanza con frenar la app y volver a arrancarla con el otro script. No hay que tocar código.

### Endpoints disponibles

| Método | Ruta                       | Descripción                                            |
|--------|----------------------------|--------------------------------------------------------|
| POST   | `/users`                   | Crear usuario                                          |
| GET    | `/users`                   | Listar usuarios                                        |
| GET    | `/users/:id`               | Obtener un usuario                                     |
| PUT    | `/users/:id`               | Actualizar un usuario                                  |
| DELETE | `/users/:id`               | Borrado lógico de un usuario                           |
| GET    | `/users/:id/historial`     | Ver el historial de cambios                            |
| POST   | `/users/:id/notify`        | Enviar SMS, WhatsApp o llamada (Twilio)                |

Ejemplo de `POST /users`:

```json
{
  "nombre": "Ignacio",
  "email": "ignacio@example.com",
  "telefono": "+5491112345678",
  "edad": 25
}
```

Ejemplo de `POST /users/:id/notify`:

```json
{
  "type": "sms",
  "message": "Hola, este es un mensaje de prueba"
}
```

## Decisiones de Modelado

### ¿Por qué elegiste cierta estructura para las tablas/colecciones?

Para `users` me quedé con lo justo y necesario para identificar y poder contactar a alguien: nombre, email, teléfono y edad, más los timestamps que se llenan solos. El email lo dejé como único porque, al final, es el dato que distingue a una persona de otra en este tipo de sistemas. Si dos usuarios pudieran tener el mismo no habría forma de saber a cuál estás notificando, y el update (que en algún punto busca por email para mantener todo sincronizado) se rompería. La alternativa sería depender siempre del id interno y aceptar duplicados, pero eso ensucia los datos al pedo.

El `deletedAt` lo uso en lugar de borrar el registro porque me sirve para hacer borrado lógico. La idea es que el usuario "desaparece" de las consultas normales pero el dato sigue ahí: el historial sigue teniendo a quién apuntar, podés auditar qué pasó, y si alguien borró algo por error lo recuperás sin drama.

La edad la sumé porque la consigna pedía un campo extra y me pareció lo más razonable: es un dato simple, fácil de validar y que tiene sentido en un CRUD de personas. Otras opciones tipo "comentario" o "dirección" eran texto libre sin demasiada estructura, así que las descarté.

Los timestamps (`createdAt`, `updatedAt`) están más que nada para auditoría rápida: si solo querés saber cuándo se creó el usuario o cuándo fue la última vez que lo tocaron, lo tenés ahí sin necesidad de ir a buscar al historial.

Para `user_historial` guardo lo mínimo para poder reconstruir qué pasó con un usuario: a quién pertenece (`userId`), qué se hizo (`accion`: CREATE, UPDATE o DELETE), cómo estaba antes, cómo quedó después, qué campos cambiaron y cuándo pasó.

### ¿Cómo manejaste las diferencias entre SQL y NoSQL?

La idea fue mantener el mismo modelo conceptual en los dos motores (mismos campos, mismos nombres) pero dejando que cada uno use lo suyo sin forzar nada. En PostgreSQL uso TypeORM, con tipos estrictos, `unique` declarativo en el email, `softRemove` nativo y `jsonb` para los campos flexibles del historial. En MongoDB uso Mongoose con un schema equivalente, `unique: true` a nivel índice, `deletedAt` manual para el soft delete, y campos tipo `Object` para los valores del historial, que es lo natural en Mongo.

La diferencia más fuerte entre los dos es el id: Postgres usa un `number` autoincremental y Mongo usa `ObjectId`. Lo resolví haciendo que el contrato del repositorio acepte siempre `id: string`, y que cada implementación lo parsee a lo que necesita por dentro. Así el controller y el service no se enteran de la diferencia y el código de arriba no cambia.

Para no terminar escribiendo dos veces la misma lógica apliqué patrón Strategy: hay una sola clase abstracta `UsersRepository` con el contrato, y dos implementaciones (`PostgresUsersRepository` y `MongoUsersRepository`) que hacen lo mismo cada una con su motor. La variable de entorno `DB_ENGINE` decide cuál se inyecta al arrancar.

### ¿Qué consideraciones tuviste para el historial?

Pensé en cuatro cosas básicamente: qué guardar, cómo guardarlo, dónde guardarlo y cuándo registrarlo.

Sobre qué guardar: la acción, los valores anteriores, los valores nuevos, los campos modificados y el timestamp. Lo de guardar anteriores Y nuevos no es redundante: si solo guardara los nuevos perdería el contexto de qué se reemplazó, y la pregunta típica de "¿qué tenía este usuario antes de que lo modifiquen?" se vuelve imposible de contestar sin reconstruir toda la cadena de cambios.

Sobre cómo guardarlo: usé `jsonb` en Postgres (y `Object` en Mongo) en vez de columnas fijas porque el "estado anterior" de un usuario es básicamente una foto del registro entero. Si mañana le agrego un campo nuevo a `users`, no quiero tener que migrar también la tabla de historial. Con `jsonb` me ahorro ese problema y además, en Postgres, sigue siendo indexable y consultable.

Lo de `camposModificados` como array separado parece redundante porque podrías sacar la diferencia comparando los dos JSON, pero hacer eso en cada lectura es caro y propenso a errores. Tenerlo precalculado me deja contestar "qué cambió en este update" con una sola lectura, sin diff. Es desnormalización a propósito para optimizar cómo se consulta después.

Sobre dónde guardarlo: lo dejé en una tabla/colección aparte y no embebido en el usuario, porque el historial crece sin techo. Un usuario que se edita mucho puede tener cientos de entradas, y mezclarlo con el documento haría que cada `findOne` traiga un payload enorme. Separado lo puedo paginar, indexar por `userId` y, lo que más me importa, el historial sobrevive al borrado lógico del usuario, así la auditoría no se pierde aunque el registro original quede marcado como borrado.

Y por último, cuándo se registra: el historial se escribe automáticamente desde el repositorio en cada operación de escritura. No depende de que el código de negocio se acuerde de llamar a una función, así no se puede "olvidar" de loguear algo.

## Arquitectura

### ¿Cómo organizaste el código?

La estructura sigue lo estándar de NestJS con módulos por dominio. En `users/` está todo lo del CRUD: el controller con los endpoints HTTP, el service como fachada, el módulo que arma las dependencias, los DTOs para los inputs, las entidades de TypeORM, los schemas de Mongoose y la carpeta `repositories/` donde vive el patrón Strategy con la clase abstracta y las dos implementaciones. En `notifications/` está el wrapper de Twilio para SMS, WhatsApp y llamadas, separado del módulo de usuarios porque mandar notificaciones no tiene nada que ver con la persistencia y no quería mezclarlo.

El `app.module.ts` es el punto de entrada, y lo que tiene de particular es que carga la conexión a la base de datos de forma condicional: si `DB_ENGINE=postgres` solo abre `TypeOrmModule`, y si es `mongo` solo abre `MongooseModule`. De esa forma no necesitás tener las dos bases corriendo al mismo tiempo para levantar la app, alcanza con la que vas a usar.

### ¿Cómo separaste la lógica de negocio?

Apliqué patrón Strategy para que la lógica de negocio sea agnóstica del motor de base de datos. La clase abstracta `UsersRepository` define el contrato (`create`, `findAll`, `findOne`, `update`, `remove`, `getHistorial`) y es lo único que el resto del código conoce. Después tengo dos implementaciones concretas, `PostgresUsersRepository` y `MongoUsersRepository`, donde adentro vive toda la lógica específica de cada motor, incluido el registro del historial.

El `UsersService` quedó como una fachada delgada que solo delega al repositorio inyectado. Literalmente no sabe ni le importa cuál motor está abajo: para él, todo entra y sale por la misma interfaz. El `UsersController` habla con el service vía HTTP y acepta `id: string` para que sirva tanto para el `number` de Postgres como para el `ObjectId` de Mongo, sin tener que duplicar rutas ni adaptar nada.

El `UsersModule` es donde se decide qué implementación usar: lee `process.env.DB_ENGINE` y registra el repositorio con `useClass`, apuntando a la clase que corresponda. Además importa de forma condicional solo el `forFeature` del motor activo, porque si cargara los dos Nest se rompería tratando de resolver dependencias del que no está conectado.

El `NotificationsService` está aparte porque no tiene nada que ver con la persistencia. Si mañana cambio de proveedor (de Twilio a otro) solo toco ese archivo y el resto del código ni se entera.

Para el manejo de errores básico que pide la consigna usé `class-validator` en todos los DTOs (email válido, campos no vacíos, edad entera entre 0 y 150, `type` de notificación restringido a `sms`/`whatsapp`/`call`) y un `ValidationPipe` global con `whitelist` y `forbidNonWhitelisted`, así si te mandan un body con campos extra o tipos inválidos la app responde 400 antes de tocar la base. Además, los repositorios chequean si ya existe un usuario con el mismo email antes de crear o actualizar, y devuelven `409 Conflict` con un mensaje claro en vez de dejar que se rompa contra el constraint de la base.

Para probar el intercambio de motor dejé dos scripts en `package.json`:

```bash
npm run start:pg      # arranca contra PostgreSQL
npm run start:mongo   # arranca contra MongoDB
```

Y eso es todo: para cambiar de motor no se toca una sola línea de service, controller, DTOs ni rutas.

## Desafíos y Soluciones

### ¿Qué problemas enfrentaste?

El primero fue con Twilio: por defecto, si no le pasás credenciales válidas al crear el cliente, la librería rompe el arranque de toda la app. Y como las credenciales reales te las dan recién en la entrevista, necesitaba sí o sí que la app pudiera levantar sin ellas para poder ir desarrollando el resto. Para poder probar el endpoint de notificaciones igual, me creé una cuenta free trial de Twilio, conseguí mis propias credenciales y un número de prueba, y dejé todo testeado contra esa cuenta antes de la entrevista.

El segundo fue más interesante. En una primera versión tenía la app escribiendo en las dos bases en paralelo desde el mismo service, y eso me trajo dos dolores de cabeza: por un lado el código quedaba mezclado, con TypeORM y Mongoose conviviendo en el mismo archivo, y por otro cualquier cambio en el modelo había que hacerlo dos veces sin que las bases se desincronicen. No se sentía bien.

### ¿Cómo los resolviste o cómo los resolverías?

Para Twilio hice que el service revise si las credenciales son válidas antes de crear el cliente: si no lo son, la app arranca igual y solo te avisa con un error si intentás usar el endpoint de notificaciones. Así podés trabajar tranquilo en el resto sin tener que poner credenciales falsas, y cuando enchufás las reales (las del free trial o las que te dan en la entrevista) el endpoint pasa a funcionar sin tocar nada más.

Lo de la doble escritura lo resolví refactorizando a patrón Strategy. Saqué toda la lógica de persistencia del service y la metí en dos repositorios separados, uno para Postgres y otro para Mongo, cada uno con su motor. El service ahora solo delega, y el `UsersModule` decide cuál inyectar leyendo `DB_ENGINE`. Además el `AppModule` carga condicionalmente solo la conexión que se va a usar, así no tenés que tener las dos bases levantadas al mismo tiempo. Cambiar de motor terminó siendo tan simple como correr `npm run start:pg` o `npm run start:mongo`.

### ¿Qué mejorarías con más tiempo?

Sumaría tests: unitarios para cada repositorio mockeando TypeORM y Mongoose, y de integración levantando bases reales en Docker para asegurarme de que las dos implementaciones se comportan igual. También usaría migraciones en lugar de dejar que TypeORM cree las tablas solo: `synchronize: true` está bien para desarrollo pero en producción es peligroso. Agregaría la propia API al `docker-compose.yml` (hoy solo levanta Postgres y Mongo), así correr el proyecto desde cero sería un único comando. Y por último, sumaría documentación con Swagger (`@nestjs/swagger`) para tener la spec autogenerada y poder probar los endpoints desde el navegador.
