# BayesGuard

Prototipo universitario para detectar ciberataques y accesos sospechosos mediante modelos estadísticos y probabilísticos. Evalúa niveles de riesgo y genera alertas preventivas simuladas para proteger información empresarial. Todos los casos, datos y umbrales son simulados.

## Ejecutar en Windows (PowerShell + Visual Studio Code)

1. Abre la carpeta `BayesGuard` en Visual Studio Code y abre una terminal de PowerShell.
2. Crea y activa el entorno virtual:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

3. Instala dependencias:

```powershell
pip install -r requirements.txt
```

4. Asegúrate de que MySQL esté iniciado. Crea la base y tabla (ajusta el usuario si hace falta):

```powershell
mysql -u root -p < schema.sql
```

5. Copia `.env.example` como `.env` y completa tu contraseña de MySQL:

```powershell
Copy-Item .env.example .env
```

6. Arranca la web:

```powershell
python app.py
```

Abre `http://127.0.0.1:5000`.

## Prueba para la exposición

Selecciona **“Varios intentos fallidos”**. Usa 5% de probabilidad inicial, 80% de evidencia dado acceso sospechoso y 10% dado acceso legítimo. El resultado esperado es **29,63%**, nivel **Moderado**. Pulsa “Analizar y guardar”, recarga la página y confirma que el registro permanece en el historial y actualiza el gráfico.

Si MySQL no se puede conectar, la página mostrará un aviso claro y no afirmará que guardó el análisis.
