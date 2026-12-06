function link(scope, element) {
    var c = scope.c

    // 文件输入框和拖放没有对应的 AngularJS 指令，在这里接事件。
    element.on('change', '#leave-files', function (event) {
        var input = event.target
        scope.$apply(function () {
            c.addFiles(input.files)
        })
        input.value = ''
    })
    element.on('dragover', '.leave-drop', function (event) {
        event.preventDefault()
        angular.element(event.currentTarget).addClass('leave-drop-over')
    })
    element.on('dragleave', '.leave-drop', function (event) {
        angular.element(event.currentTarget).removeClass('leave-drop-over')
    })
    element.on('drop', '.leave-drop', function (event) {
        event.preventDefault()
        angular.element(event.currentTarget).removeClass('leave-drop-over')
        var files = event.originalEvent.dataTransfer.files
        scope.$apply(function () {
            c.addFiles(files)
        })
    })
}
