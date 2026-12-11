// 1. Функция чтения куки
function getCookie(name) {
    let matches = document.cookie.match(new RegExp(
        "(?:^|; )" + name.replace(/([\.$?*|{}\(\)\[\]\\\/\+^])/g, '\\$1') + "=([^;]*)"
    ));
    return matches ? decodeURIComponent(matches[1]) : null;
}
// 2. Отправка формы
async function submitOrder() {
  const fullName = document.getElementById('fullName')?.value?.trim();
  const email = document.getElementById('email')?.value?.trim();
  const phone = document.getElementById('phone')?.value?.trim();
  const comment = document.getElementById('comment')?.value?.trim();
  const fileInput = document.getElementById('designFile');
  const file = fileInput?.files?.[0];
  const acceptCheckbox = document.getElementById('calc-form-accept');
  const promoCode = document.getElementById('promoCode')?.value?.trim() || '';

  if (!fullName || !email || !phone) {
    alert("Заполните обязательные поля!");
    return;
  }
  
  if (!acceptCheckbox.checked) {
	alert('Пожалуйста, подтвердите согласие с условиями');
	acceptCheckbox.focus();
	return;
  }
  
  // Защита от undefined
  if (!Array.isArray(window.orderData)) {
	  alert("Ошибка: данные формы повреждены. Обновите страницу.");
	  console.error("window.orderData is not an array:", window.orderData);
	  return;
  }
  
  if (window.orderData.length === 0) {
    alert("Добавьте хотя бы одну позицию!");
    return;
  }

  const path = window.location.pathname.toLowerCase();
  let formType = 'Форма';
  if (path.includes('/football')) formType = 'Футбол';
  else if (path.includes('/hokkey')) formType = 'Хоккей';
  else if (path.includes('/volleyball')) formType = 'Волейбол';
  else if (path.includes('/basketball')) formType = 'Баскетбол';

  let orderList = "";

  window.orderData.forEach(item => {
	const group = item.group || '—';
	const family = item.family || '—';
	const number = item.number || '—';
	const kit = item.kit || '—';

	if (formType === 'Хоккей') {
		const jersey = item.jerseySize ? (item.jerseySize + (SIZE_DATA[group]?.[item.jerseySize] ? ' / ' + SIZE_DATA[group][item.jerseySize] : '')) : '—';
		const shortsCover = item.shortsCoverSize ? (item.shortsCoverSize + (SIZE_DATA[group]?.[item.shortsCoverSize] ? ' / ' + SIZE_DATA[group][item.shortsCoverSize] : '')) : '—';
		const gaiters = item.gaitersSize ? (item.gaitersSize + (SIZE_DATA[group]?.[item.gaitersSize] ? ' / ' + SIZE_DATA[group][item.gaitersSize] : '')) : '—';
		//const gashes = item.gashesSize ? (item.gashesSize + (SIZE_DATA[group]?.[item.gashesSize] ? ' / ' + SIZE_DATA[group][item.gashesSize] : '')) : '—';

		orderList += `- ${family} ${number}: ${group}\n` +
					 `  Джемпер: ${jersey}\n` +
					 `  Чехлы на шорты: ${shortsCover}\n` +
					 `  Гетры: ${gaiters}\n` +
					 //`  Гамаши: ${gashes}\n` +
					 `  Комплект: ${kit}\n\n`;

	} else {
	// Футбол / Волейбол / Баскетбол
	const topLabel = (formType === 'Футбол') ? 'Футболка' : 'Майка';
	const shirt = item.shirtSize ? (item.shirtSize + (SIZE_DATA[group]?.[item.shirtSize] ? ' / ' + SIZE_DATA[group][item.shirtSize] : '')) : '—';
	const shorts = item.shortsSize ? (item.shortsSize + (SIZE_DATA[group]?.[item.shortsSize] ? ' / ' + SIZE_DATA[group][item.shortsSize] : '')) : '—';

	orderList += `- ${family} ${number}: ${group}\n` +
				 `  ${topLabel}: ${shirt}\n` +
				 `  Шорты: ${shorts}\n` +
                 `  Комплект: ${kit}\n\n`;
	}
  });

  // === СОБИРАЕМ FormData вместо JSON ===
  const formData = new FormData();
  formData.append('fullName', fullName);
  formData.append('email', email);
  formData.append('phone', phone);
  formData.append('comment', comment);
  formData.append('formType', formType);
  formData.append('pageUrl', window.location.href);
  formData.append('orderList', orderList);
  // Явно передаем куку в POST-параметрах
  formData.append('roistat_visit', getCookie('roistat_visit') || '');
  //передаем промокод
  formData.append('promocode', promoCode);

  // Добавляем файл, если есть
  if (file) {
    // Проверка типов на клиенте (дублируем серверную проверку)
    const allowed = ['image/jpeg', 'image/png', 'application/pdf', 'application/zip'];
    if (!allowed.includes(file.type)) {
      alert('Разрешены только JPG, PNG, PDF, ZIP');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('Файл слишком большой (макс. 10 МБ)');
      return;
    }
    formData.append('designFile', file);
  }

  try {
		const response = await fetch('/wp-content/themes/astra-child/mail-handler.php', {
			method: 'POST',
			body: formData,
			credentials: 'same-origin'
		});

		const result = await response.json();

		if (result.success) {
			// Очищаем данные формы
			localStorage.removeItem('orderData');
			window.orderData = [];
			renderTable();
			if (fileInput) fileInput.value = '';

			// Редирект, если сервер вернул URL
			if (result.redirect) {
				window.location.href = result.redirect;
			} else {
				// Фолбэк: если redirect не пришёл, показываем alert
				alert('Заказ успешно отправлен!');
			}
		} else {
			alert('Ошибка: ' + (result.error || result.message || 'Не удалось отправить'));
		}
	} catch (err) {
		alert('Ошибка сети. Проверьте подключение.');
		console.error(err);
	}
}