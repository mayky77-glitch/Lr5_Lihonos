from flask import Flask, render_template

# Создаем экземпляр Flask-приложения.
app = Flask(__name__)


# Главная страница приложения: при переходе на корневой адрес
# Flask отдает HTML-шаблон из папки templates.
@app.route('/')
def hello_world():
    return render_template("index.html")


# Запускаем веб-сервер так, чтобы приложение было доступно извне контейнера/среды.
app.run("0.0.0.0")
