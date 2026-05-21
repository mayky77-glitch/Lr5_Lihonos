// Приложение показывает поток с веб-камеры и поверх него рисует найденные объекты.
// Видеопоток создается динамически, а canvas используется как прозрачный слой
// для рамок и подписей с названием класса и процентом уверенности.

// Здесь запоминается постоянный цвет рамки для каждого найденного класса объекта.
var bounding_box_colors = {};

// Минимальная уверенность предсказания, выбранная пользователем через слайдер.
var user_confidence = 0.6;

// Палитра цветов, из которой выбираются рамки для новых классов объектов.
var color_choices = [
  "#C7FC00",
  "#FF00FF",
  "#8622FF",
  "#FE0056",
  "#00FFCE",
  "#FF8000",
  "#00B7EB",
  "#FFFF00",
  "#0E7AFE",
  "#FFABAB",
  "#0000FF",
  "#CCCCCC",
];

// Флаг нужен, чтобы один раз подготовить canvas после запуска видеопотока.
var canvas_painted = false;

// Получаем canvas и его 2D-контекст для дальнейшей отрисовки рамок.
var canvas = document.getElementById("video_canvas");
var ctx = canvas.getContext("2d");

// Создаем движок inferencejs и переменную для идентификатора загруженной модели.
const inferEngine = new inferencejs.InferenceEngine();
var modelWorkerId = null;


function detectFrame() {
  // Если модель еще не загрузилась, ждем следующий кадр браузера.
  if (!modelWorkerId) return requestAnimationFrame(detectFrame);

  // Передаем текущий кадр видео в модель и получаем список предсказаний.
  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video)).then(function(predictions) {

    // При первом успешном предсказании позиционируем canvas поверх видео.
    if (!canvas_painted) {
      var video_start = document.getElementById("video1");

      canvas.top = video_start.top;
      canvas.left = video_start.left;
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      canvas.style.position = "absolute";
      video_start.style.display = "block";
      canvas.style.display = "absolute";
      canvas_painted = true;

      var loading = document.getElementById("loading");
      loading.style.display = "none";
    }

    // Запрашиваем следующий кадр и очищаем canvas перед новой отрисовкой.
    requestAnimationFrame(detectFrame);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Если видеопоток существует, рисуем рамки для всех подходящих предсказаний.
    if (video) {
      drawBoundingBoxes(predictions, ctx)
    }
  });
}

function drawBoundingBoxes(predictions, ctx) {
  // Перебираем найденные объекты и отображаем только те, которые прошли фильтр уверенности.
  for (var i = 0; i < predictions.length; i++) {
    var confidence = predictions[i].confidence;

    console.log(user_confidence)

    // Пропускаем объекты, если модель недостаточно уверена в результате.
    if (confidence < user_confidence) {
      continue
    }

    // Для каждого класса объекта выбираем цвет один раз и переиспользуем его дальше.
    if (predictions[i].class in bounding_box_colors) {
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
    } else {
      var color =
        color_choices[Math.floor(Math.random() * color_choices.length)];
      ctx.strokeStyle = color;
      // Удаляем использованный цвет, чтобы разные классы чаще получали разные рамки.
      color_choices.splice(color_choices.indexOf(color), 1);

      bounding_box_colors[predictions[i].class] = color;
    }

    // Roboflow возвращает центр рамки, поэтому переводим координаты к левому верхнему углу.
    var prediction = predictions[i];
    var x = prediction.bbox.x - prediction.bbox.width / 2;
    var y = prediction.bbox.y - prediction.bbox.height / 2;
    var width = prediction.bbox.width;
    var height = prediction.bbox.height;

    // Рисуем прямоугольник вокруг объекта.
    ctx.rect(x, y, width, height);

    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();

    // Настраиваем цвет и толщину рамки, затем выводим подпись над объектом.
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = "4";
    ctx.strokeRect(x, y, width, height);
    ctx.font = "25px Arial";
    ctx.fillText(prediction.class + " " + Math.round(confidence * 100) + "%", x, y - 10);
  }
}

function webcamInference() {
  // Показываем статус загрузки, пока пользователь дает доступ к камере и загружается модель.
  var loading = document.getElementById("loading");
  loading.style.display = "block";

  // Запрашиваем доступ к камере; для мобильных устройств предпочитаем основную камеру.
  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })
    .then(function(stream) {
      // Создаем video-элемент программно и подключаем к нему поток с камеры.
      video = document.createElement("video");
      video.srcObject = stream;
      video.id = "video1";

      // Скрываем видео до полной готовности потока.
      video.style.display = "none";
      video.setAttribute("playsinline", "");

      document.getElementById("video_canvas").after(video);

      // Когда браузер получил метаданные видео, запускаем воспроизведение.
      video.onloadedmetadata = function() {
        video.play();
      }

      // После старта видео синхронизируем размеры video и canvas.
      video.onplay = function() {
        height = video.videoHeight;
        width = video.videoWidth;

        video.width = width;
        video.height = height;
        video.style.width = 640 + "px";
        video.style.height = 480 + "px";

        canvas.style.width = 640 + "px";
        canvas.style.height = 480 + "px";
        canvas.width = width;
        canvas.height = height;

        document.getElementById("video_canvas").style.display = "block";
      };

      ctx.scale(1, 1);

      // Загружаем модель Roboflow с настройками из index.html.
      inferEngine.startWorker(MODEL_NAME, MODEL_VERSION, publishable_key, [{ scoreThreshold: CONFIDENCE_THRESHOLD }])
        .then((id) => {
          modelWorkerId = id;
          // После загрузки модели запускаем бесконечный цикл распознавания кадров.
          detectFrame();
        });
    })
    .catch(function(err) {
      // Если пользователь запретил камеру или произошла ошибка, выводим ее в консоль.
      console.log(err);
    });
}

function changeConfidence () {
  // Значение слайдера хранится в процентах, а модель использует диапазон от 0 до 1.
  user_confidence = document.getElementById("confidence").value / 100;
}

// Обновляем порог уверенности каждый раз, когда пользователь двигает слайдер.
document.getElementById("confidence").addEventListener("input", changeConfidence);

// Запускаем приложение сразу после загрузки скрипта.
webcamInference();
