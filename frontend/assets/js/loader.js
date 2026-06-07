// Клики сразу отключены, чтобы пользователь не мог взаимодействовать с не до конца загруженной страницей
document.body.style.pointerEvents = "none";

document.addEventListener('DOMContentLoaded', function() {
    document.querySelector(".loader-div").classList.add('hidden');
    document.body.style.pointerEvents = "all";
});